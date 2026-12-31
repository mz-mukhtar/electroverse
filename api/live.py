"""The live board: a WebSocket for each open page of a project.

People on the same branch share one board. Each change is checked and applied
in the database, one at a time for a branch, and then sent to everyone on it.
The database is the only copy: what is kept in memory here is who is connected,
what they have selected and who is writing where. The app is one process, so
that memory is all there is.

SQLite is only touched in threads (asyncio.to_thread), never on the event loop.
"""

import asyncio
import json
import time
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Annotated, Any, Literal, Union
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Path, Query, WebSocket
from pydantic import Field, TypeAdapter
from starlette.responses import JSONResponse

from . import notices
from .accounts import COOKIE, digest
from .db import connect
from .limits import RateLimit
from .ops import DocField, Outcome, apply
from .merging import MAX_STORED, TOO_LARGE
from .projects import NOT_ALLOWED, about, access, branch_of, touch
from .schema import Model, PartId

MAX_MESSAGE = 64 * 1024  # bytes
MESSAGES = (200, 5)  # at most so many in so many seconds, for one connection
MAX_CONNECTIONS = 10  # for one person
CONNECTS = (120, 60)
SWEEP_SECONDS = 2  # how soon a removal, a new role or the end of a session takes effect at the latest
IDLE_SECONDS = 60  # a field of the documentation is let go when nothing was written for so long
WAITING = 2000  # messages for a connection too slow to take them
KEEP_CLIENTS = 7 * 24 * 3600

# Why the server closed a connection. The page has words for each.
TOO_BIG, TOO_FAST, SIGNED_OUT, REMOVED, DELETED, REPLACED, SLOW = 1009, 4429, 4401, 4403, 4404, 4409, 4408


class Change(Model):
    """`seq` numbers a page's changes from 1. One sent again is answered again and not done twice."""
    type: Literal["change"]
    seq: Annotated[int, Field(ge=1, le=2**53)]
    ops: Annotated[list[Any], Field(min_length=1, max_length=600)]


class Select(Model):
    type: Literal["select"]
    parts: Annotated[list[PartId], Field(max_length=100)]


class Write(Model):
    type: Literal["write", "leave"]
    field: DocField


class Sync(Model):
    type: Literal["sync"]


class Ping(Model):
    """A page asks now and then whether the connection still works: a browser cannot tell by itself."""
    type: Literal["ping"]


INCOMING = TypeAdapter(Annotated[Union[Change, Select, Write, Sync, Ping], Field(discriminator="type")])


# ---- In the database. Each of these runs in a thread. ----

SESSION = ("SELECT users.id, users.name FROM sessions JOIN users ON users.id = sessions.user_id "
           "WHERE token_hash = ? AND expires_at > ?")


def person(db, token_hash: str):
    return db.execute(SESSION, (token_hash, int(time.time()))).fetchone()


def enter(token_hash: str, project_id: int, branch_id: int) -> tuple[int, str, str]:
    """Who this is and their role, or the refusal that the same request over HTTP would get."""
    with connect() as db:
        user = person(db, token_hash)
        if not user:
            raise HTTPException(401, "Sign in first.")
        project = access(db, project_id, user)
        branch_of(db, project_id, branch_id)
        return user["id"], user["name"], project["role"]


def opening(project_id: int, branch_id: int, client: str, user_id: int) -> dict | None:
    """The board as it is, and the last change of this page that is in it."""
    with connect() as db:
        db.execute("BEGIN")  # both of one moment
        branch = db.execute("SELECT * FROM branches WHERE id = ? AND project_id = ?", (branch_id, project_id)).fetchone()
        if not branch:
            return None
        last = db.execute("SELECT seq, reply FROM live_clients WHERE client = ? AND user_id = ? AND branch_id = ?",
                          (client, user_id, branch_id)).fetchone()
        return {"revision": branch["revision"], "board": json.loads(branch["draft"]), "seq": last["seq"] if last else 0,
                **(json.loads(last["reply"]) if last else {"added": [], "refused": []}), "project": about(db, project_id)}


@dataclass
class Applied:
    before: int  # the revision it was applied to
    revision: int
    reply: dict  # "added" and "refused", for the sender
    ops: list[dict] = field(default_factory=list)
    board: str = ""


def make_change(token_hash: str, project_id: int, branch_id: int, client: str, change: Change,
                writers: dict[str, str]) -> Applied | int:
    """Checks who asks, applies the change and saves the draft, or says why the connection has to end."""
    with connect(write=True) as db:
        user = person(db, token_hash)
        if not user:
            return SIGNED_OUT
        try:
            role = access(db, project_id, user)["role"]
            branch = branch_of(db, project_id, branch_id)
        except HTTPException:
            return REMOVED
        revision = branch["revision"]
        if role == "viewer":
            return Applied(revision, revision, {"added": [], "refused": [NOT_ALLOWED["editor"]]})
        last = db.execute("SELECT user_id, seq, reply FROM live_clients WHERE client = ?", (client,)).fetchone()
        if last and last["user_id"] == user["id"] and change.seq <= last["seq"]:
            return Applied(revision, revision, json.loads(last["reply"]))

        outcome: Outcome = apply(json.loads(branch["draft"]), change.ops, writers)
        board = stored_as_is(outcome.board)
        if len(board.encode()) > max(MAX_STORED, len(branch["draft"].encode())):
            outcome = Outcome({}, added=[None] * len(outcome.added), refused=[TOO_LARGE])
        reply = {"added": outcome.added, "refused": outcome.refused}
        if outcome.ops:
            db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?", (board, branch_id))
            touch(db, project_id)
        db.execute("INSERT OR REPLACE INTO live_clients (client, user_id, branch_id, seq, reply, at) VALUES (?, ?, ?, ?, ?, ?)",
                   (client, user["id"], branch_id, change.seq, json.dumps(reply), int(time.time())))
        return Applied(revision, revision + bool(outcome.ops), reply, outcome.ops, board)


def stored_as_is(board: dict) -> str:
    """As projects.stored() writes it, for a board whose parts have just been checked."""
    return json.dumps(board, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def read_branch(branch_id: int) -> tuple[int, str] | None:
    with connect() as db:
        row = db.execute("SELECT revision, draft FROM branches WHERE id = ?", (branch_id,)).fetchone()
        return (row["revision"], row["draft"]) if row else None


def read_about(project_id: int) -> dict | None:
    with connect() as db:
        db.execute("BEGIN")
        if db.execute("SELECT 1 FROM projects WHERE id = ?", (project_id,)).fetchone():
            return about(db, project_id)


def standing(asked: list[tuple[str, int]]) -> list[str | int]:
    """For each (session, project): the role held now, or why the connection has to end."""
    with connect() as db:
        answers = []
        for token_hash, project_id in asked:
            user = person(db, token_hash)
            if not user:
                answers.append(SIGNED_OUT)
                continue
            try:
                answers.append(access(db, project_id, user)["role"])
            except HTTPException:
                there = db.execute("SELECT 1 FROM projects WHERE id = ?", (project_id,)).fetchone()
                answers.append(REMOVED if there else DELETED)
        return answers


def forget_old_clients() -> None:
    with connect() as db:
        db.execute("DELETE FROM live_clients WHERE at < ?", (int(time.time()) - KEEP_CLIENTS,))


# ---- In memory. All of this runs on the event loop. ----

@dataclass(eq=False)
class Connection:
    ws: WebSocket
    id: int
    client: str
    token_hash: str
    project: int
    branch: int
    user: int
    name: str
    role: str
    colour: int = 0
    selected: list[str] = field(default_factory=list)
    ready: bool = False  # it has been sent the board, and so may be sent changes to it
    ended: bool = False
    outbox: asyncio.Queue = field(default_factory=lambda: asyncio.Queue(WAITING))
    tasks: list[asyncio.Task] = field(default_factory=list)
    rate: RateLimit = field(default_factory=lambda: RateLimit(*MESSAGES))

    def send(self, message: str | dict) -> None:
        if self.ended:
            return
        try:
            self.outbox.put_nowait(message if isinstance(message, str) else json.dumps(message, ensure_ascii=False))
        except asyncio.QueueFull:
            hub.end(self, SLOW)
            for task in self.tasks:
                task.cancel()

    async def deliver(self) -> None:
        """Sends what is waiting, so that nobody waits for a slow connection but itself."""
        while isinstance(message := await self.outbox.get(), str):
            await self.ws.send_text(message)
        await self.ws.close(message)


@dataclass
class Room:
    """One branch: its changes are made one after the other."""
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    announced: int = 0  # the revision everyone here has been sent
    writing: dict[str, tuple[Connection, float]] = field(default_factory=dict)


class Hub:
    def __init__(self):
        self.connections: set[Connection] = set()
        self.rooms: dict[int, Room] = defaultdict(Room)
        self.projects: dict[int, asyncio.Lock] = defaultdict(asyncio.Lock)
        self.arriving: dict[int, int] = defaultdict(int)  # connections being checked, by person
        self.connects = RateLimit(*CONNECTS)
        self.loop: asyncio.AbstractEventLoop | None = None
        self.sweeper: asyncio.Task | None = None
        self.running: set[asyncio.Task] = set()
        self.next_id = 0

    def leave_word(self, work) -> None:
        """From any thread: runs `work()`, a coroutine, on the event loop."""
        if self.connections and self.loop and self.loop.is_running():
            self.loop.call_soon_threadsafe(lambda: self.start(work()))

    def start(self, work) -> asyncio.Task:
        task = asyncio.ensure_future(work)
        self.running.add(task)  # the loop itself does not keep it
        task.add_done_callback(self.running.discard)
        return task

    def those(self, project: int | None = None, branch: int | None = None) -> list[Connection]:
        return [c for c in self.connections if c.ready and (project is None or c.project == project)
                and (branch is None or c.branch == branch)]

    def to_branch(self, branch: int, message: dict, but: Connection | None = None) -> None:
        text = json.dumps(message, ensure_ascii=False)
        for c in self.those(branch=branch):
            if c is not but:
                c.send(text)

    async def tell(self, project: int, message: dict) -> None:
        text = json.dumps(message, ensure_ascii=False)
        for c in self.those(project):
            c.send(text)

    # Who is here

    def show_people(self, project: int) -> None:
        here = self.those(project)
        text = json.dumps({"type": "people", "people": self.people(here)}, ensure_ascii=False)
        for c in here:
            c.send(text)

    @staticmethod
    def people(here: list[Connection]) -> list[dict]:
        """By name. Nothing that signs a person in, and no email."""
        return [{"id": c.id, "user": c.user, "name": c.name, "role": c.role, "colour": c.colour, "branch": c.branch,
                 "selected": c.selected} for c in sorted(here, key=lambda c: c.id)]

    def colour_for(self, me: Connection) -> int:
        """One colour for a person, however many pages they have open."""
        others = {c.user: c.colour for c in self.connections if c.project == me.project and c is not me}
        if me.user in others:
            return others[me.user]
        return next(n for n in range(len(others) + 1) if n not in others.values())

    async def join(self, me: Connection) -> None:
        self.loop = asyncio.get_running_loop()
        for old in [c for c in self.connections if c.client == me.client and c.user == me.user]:
            self.end(old, REPLACED)  # the same page, back before its lost connection was noticed
        me.colour = self.colour_for(me)
        self.connections.add(me)
        if not self.sweeper or self.sweeper.done():
            self.sweeper = asyncio.ensure_future(self.sweep())
        room = self.rooms[me.branch]
        async with room.lock:
            state = await asyncio.to_thread(opening, me.project, me.branch, me.client, me.user)
            if me.ended:
                return
            if state is None:
                return self.end(me, DELETED)
            if not self.those(branch=me.branch):
                room.announced = state["revision"]
            me.ready = True
            me.send({"type": "hello", "you": me.id, "role": me.role, **state, "writing": self.writing(room),
                     "people": self.people(self.those(me.project))})
        self.show_people(me.project)

    def end(self, me: Connection, code: int | None = None) -> None:
        """Takes a connection out at once: nothing more is taken from it or sent to it. With a code, closes it."""
        if me.ended:
            return
        me.ended = True
        self.connections.discard(me)
        if code is not None:
            while not me.outbox.empty():
                me.outbox.get_nowait()
            me.outbox.put_nowait(code)
        self.let_go(me)
        self.show_people(me.project)

    # Writing in the documentation

    @staticmethod
    def writing(room: Room) -> dict:
        return {name: {"id": c.id, "name": c.name} for name, (c, _) in room.writing.items()}

    def writers(self, branch: int, user: int) -> dict[str, str]:
        """May be called from another thread."""
        room = self.rooms.get(branch)
        return {name: c.name for name, (c, _) in dict(room.writing).items() if c.user != user} if room else {}

    def hold(self, me: Connection, name: str) -> None:
        """One writer to a field. Whoever has it keeps it."""
        room = self.rooms[me.branch]
        if me.ended or me.role == "viewer" or (name in room.writing and room.writing[name][0] is not me):
            return
        new = name not in room.writing
        room.writing[name] = (me, time.monotonic())
        if new:
            self.to_branch(me.branch, {"type": "writing", "writing": self.writing(room)})

    def let_go(self, me: Connection, only: str | None = None) -> None:
        room = self.rooms[me.branch]
        mine = [name for name, (c, _) in room.writing.items() if c is me and only in (None, name)]
        for name in mine:
            del room.writing[name]
        if mine:
            self.to_branch(me.branch, {"type": "writing", "writing": self.writing(room)})

    # Changes

    async def change(self, me: Connection, change: Change) -> None:
        room = self.rooms[me.branch]
        async with room.lock:
            if me.ended:
                return
            for op in change.ops:
                if isinstance(op, dict) and op.get("op") == "doc" and op.get("field") in DocField.__args__:
                    self.hold(me, op["field"])
            writers = {name: c.name for name, (c, _) in room.writing.items() if c is not me}
            made = await asyncio.to_thread(make_change, me.token_hash, me.project, me.branch, me.client, change, writers)
            if isinstance(made, int):
                return self.end(me, made)
            answer = {"seq": change.seq, **made.reply}
            if made.before != room.announced:
                # Another route changed the board and word of it is still on its way: send all of it.
                message = {"type": "board", "revision": made.revision, "why": None, "board": None}
                current = await asyncio.to_thread(read_branch, me.branch)
                if current is None:
                    return
                message["revision"], message["board"] = current[0], json.loads(current[1])
                room.announced = current[0]
                self.to_branch(me.branch, message, but=me)
            else:
                message = {"type": "changed", "revision": made.revision, "ops": made.ops, "by": me.name}
                room.announced = made.revision
                if made.ops:
                    self.to_branch(me.branch, message, but=me)
            me.send({**message, **answer})

    async def resend(self, me: Connection, why: str | None = None) -> None:
        async with self.rooms[me.branch].lock:
            current = await asyncio.to_thread(read_branch, me.branch)
            if current:
                me.send({"type": "board", "revision": current[0], "board": json.loads(current[1]), "why": why})

    async def refresh(self, project: int, whys: dict[int | None, str | None]) -> None:
        """After a change by an ordinary route: puts out whoever may no longer be here, then sends what is new."""
        async with self.projects[project]:
            here = [c for c in self.connections if c.project == project]
            await self.check(here)
            for branch in {c.branch for c in here}:
                room = self.rooms[branch]
                async with room.lock:
                    current = await asyncio.to_thread(read_branch, branch)
                    if current and current[0] != room.announced:
                        room.announced = current[0]
                        self.to_branch(branch, {"type": "board", "revision": current[0], "board": json.loads(current[1]),
                                                "why": whys.get(branch)})
            if info := await asyncio.to_thread(read_about, project):
                await self.tell(project, {"type": "project", "project": info})

    # Standing

    async def check(self, connections: list[Connection]) -> None:
        """Ends the connections of those who are signed out or removed, and passes on new roles."""
        connections = [c for c in connections if not c.ended]
        if not connections:
            return
        answers = await asyncio.to_thread(standing, [(c.token_hash, c.project) for c in connections])
        moved = set()
        for c, answer in zip(connections, answers):
            if isinstance(answer, int):
                self.end(c, answer)
            elif answer != c.role and not c.ended:
                c.role = answer
                if answer == "viewer":
                    self.let_go(c)
                c.send({"type": "role", "role": answer})
                moved.add(c.project)
        for project in moved:
            self.show_people(project)

    async def sweep(self) -> None:
        """Every so often, for what no route here can tell: reset_password runs in a process of its own."""
        await asyncio.to_thread(forget_old_clients)
        while self.connections or self.rooms or self.projects:
            await asyncio.sleep(SWEEP_SECONDS)
            try:
                await self.check(list(self.connections))
            except Exception as error:  # a database too busy, say: it is asked again soon
                print(f"live: could not check who is connected: {error}")
            long_ago = time.monotonic() - IDLE_SECONDS
            for room in list(self.rooms.values()):
                for name, (c, at) in list(room.writing.items()):
                    if at < long_ago:
                        self.let_go(c, name)
            for kept, wanted in ((self.rooms, {c.branch for c in self.connections}),
                                 (self.projects, {c.project for c in self.connections})):
                for key in [k for k, v in kept.items() if k not in wanted and not (v.lock if isinstance(v, Room) else v).locked()]:
                    del kept[key]


hub = Hub()
notices.hub = hub

router = APIRouter()


def same_site(ws: WebSocket) -> bool:
    """A browser always sends Origin with a WebSocket, and lets no page change it."""
    origin = ws.headers.get("origin", "")
    return bool(origin) and urlsplit(origin).netloc.lower() == ws.headers.get("host", "").lower()


async def refuse(ws: WebSocket, status: int, detail: str) -> None:
    """Before accepting: the browser is told only that it failed, and then asks over HTTP why."""
    if "websocket.http.response" in ws.scope.get("extensions", {}):
        await ws.send_denial_response(JSONResponse({"detail": detail}, status_code=status))
    else:
        await ws.close()


@router.websocket("/api/projects/{project_id}/live")
async def live(ws: WebSocket, project_id: Annotated[int, Path(ge=1, le=2**62)], branch: Annotated[int, Query(ge=1, le=2**62)],
               client: Annotated[str, Query(pattern=r"^[A-Za-z0-9-]{16,64}$")]):
    """`client` is a random name that a page gives itself, and keeps when it connects again."""
    if not same_site(ws):
        return await refuse(ws, 403, "This request came from another site.")
    token = ws.cookies.get(COOKIE)
    if not token:
        return await refuse(ws, 401, "Sign in first.")
    token_hash = digest(token)
    try:
        user, name, role = await asyncio.to_thread(enter, token_hash, project_id, branch)
    except HTTPException as error:
        return await refuse(ws, error.status_code, error.detail)
    others = [c for c in hub.connections if c.user == user and c.client != client]
    if len(others) + hub.arriving[user] >= MAX_CONNECTIONS or hub.connects.wait(str(user)):
        return await refuse(ws, 429, "This account has too many projects open at once. Close some of them.")
    hub.connects.record(str(user))
    hub.arriving[user] += 1
    try:
        await ws.accept()
        hub.next_id += 1
        me = Connection(ws, hub.next_id, client, token_hash, project_id, branch, user, name, role)
        me.tasks = [asyncio.ensure_future(me.deliver()), asyncio.ensure_future(listen(me))]
    finally:
        hub.arriving[user] -= 1
        if not hub.arriving[user]:
            del hub.arriving[user]
    try:
        await asyncio.wait(me.tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        hub.end(me)
        for task in me.tasks:
            task.cancel()
        for result in await asyncio.gather(*me.tasks, return_exceptions=True):
            # A connection that breaks off is an everyday thing; anything else is a fault to see in the log.
            if isinstance(result, Exception) and not isinstance(result, (RuntimeError, OSError)) \
                    and type(result).__name__ not in ("WebSocketDisconnect", "ClientDisconnected"):
                raise result


async def listen(me: Connection) -> None:
    await hub.join(me)
    while not me.ended:
        message = await me.ws.receive()
        if message["type"] == "websocket.disconnect":
            return
        text = message.get("text")
        if text is None or len(text) > MAX_MESSAGE or len(text.encode()) > MAX_MESSAGE:
            hub.end(me, TOO_BIG)
        elif me.rate.wait(""):
            hub.end(me, TOO_FAST)
        else:
            me.rate.record("")
            await take(me, text)
    await asyncio.Event().wait()  # until deliver() has closed it


async def take(me: Connection, text: str) -> None:
    try:
        message = INCOMING.validate_python(json.loads(text))
    except (ValueError, RecursionError):  # ValidationError is a ValueError
        return me.send({"type": "error", "message": "That message was not understood."})
    if isinstance(message, Change):
        await hub.change(me, message)
    elif isinstance(message, Sync):
        await hub.resend(me)
    elif isinstance(message, Ping):
        me.send({"type": "pong"})
    elif isinstance(message, Select):
        if message.parts != me.selected:
            me.selected = message.parts
            hub.show_people(me.project)
    elif message.type == "write":
        hub.hold(me, message.field)
    else:
        hub.let_go(me, message.field)
