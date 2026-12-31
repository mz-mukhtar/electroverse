"""The live board and the chat: who gets in, what each change does, and who hears of it."""

import json
import os
import sqlite3
import subprocess
import sys
import time

import anyio
import pytest
from starlette.testclient import WebSocketDenialResponse
from starlette.websockets import WebSocketDisconnect
from fastapi.testclient import TestClient

from api import chat, live, notices, ops, roles
from api.main import app
from people import Group, add_member, board, fresh_limits, new_project, ok, part, student, wire

ORIGIN = "http://testserver"


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    hub = live.Hub()
    monkeypatch.setattr(live, "hub", hub)
    monkeypatch.setattr(notices, "hub", hub)
    monkeypatch.setattr(live, "SWEEP_SECONDS", 0.2)
    return tmp_path


@pytest.fixture
def group():
    return Group()


@pytest.fixture
def server():
    """All connections of a test share this one's event loop, as they do in the app."""
    with TestClient(app) as client:
        yield client


class Seat:
    """One open page."""

    def __init__(self, server, person, project, branch, client=None, origin=ORIGIN, cookie=None):
        self.client = client or os.urandom(12).hex()
        headers = {"cookie": cookie if cookie is not None else
                   "; ".join(f"{c.name}={c.value}" for c in person.cookies.jar)}
        if origin:
            headers["origin"] = origin
        self.context = server.websocket_connect(f"/api/projects/{project}/live?branch={branch}&client={self.client}", headers=headers)
        self.ws = self.context.__enter__()
        self.seq = 0
        self.hello = self.until("hello")
        self.board, self.revision = self.hello["board"], self.hello["revision"]

    def next(self, seconds=5):
        async def receive():
            with anyio.fail_after(seconds):
                return await self.ws._send_rx.receive()
        message = self.ws.portal.call(receive)
        if message["type"] == "websocket.close":
            raise WebSocketDisconnect(message["code"], message.get("reason"))
        return json.loads(message["text"])

    def until(self, kind, seconds=5, where=lambda m: True):
        while True:
            message = self.next(seconds)
            if message["type"] == "board":
                self.board, self.revision = message["board"], message["revision"]
            elif message["type"] == "changed":
                self.board, self.revision = ops.apply(self.board, message["ops"]).board, message["revision"]
            if message["type"] == kind and where(message):
                return message

    def send(self, *changes, seq=None):
        self.seq = seq or self.seq + 1
        self.ws.send_text(json.dumps({"type": "change", "seq": self.seq, "ops": list(changes)}))

    def do(self, *changes, seq=None):
        self.send(*changes, seq=seq)
        while True:
            message = self.next()
            if message["type"] in ("changed", "board"):
                self.board = message["board"] if message["type"] == "board" else ops.apply(self.board, message["ops"]).board
                self.revision = message["revision"]
                if message.get("seq") == self.seq:
                    return message

    def closed(self, seconds=5):
        try:
            while True:
                self.next(seconds)
        except WebSocketDisconnect as end:
            return end.code

    def leave(self):
        self.context.__exit__(None, None, None)


@pytest.fixture
def sit(server, group):
    seats = []

    def sit(person, branch=None, **more):
        seats.append(Seat(server, person, group.id, branch or group.main, **more))
        return seats[-1]
    yield sit
    for seat in seats:
        try:
            seat.leave()
        except Exception:
            pass  # closed by the server already


def refused(server, *a, **k):
    with pytest.raises((WebSocketDenialResponse, WebSocketDisconnect)) as error:
        Seat(server, *a, **k)
    return getattr(error.value, "status_code", None)


add = lambda name, **more: {"op": "add", "part": part(name, **more)}
put = lambda name, **values: {"op": "set", "id": name, "values": values}
names = lambda b: [p["part"]["id"] for p in b["parts"]]
found = lambda b, name: next(p for p in b["parts"] if p["part"]["id"] == name)


# ---- Getting in ----

@pytest.mark.parametrize("origin", ["http://evil.example", "http://testserver.evil.example", "http://testserver:81", "null", ""])
def test_another_origin_is_refused(server, group, origin):
    assert refused(server, group.owner, group.id, group.main, origin=origin) == 403


def test_without_a_session_nobody_gets_in(server, group):
    assert refused(server, None, group.id, group.main, cookie="") == 401
    assert refused(server, None, group.id, group.main, cookie="session=made-up") == 401


def test_only_members_get_in_and_only_to_the_projects_own_branches(server, group):
    assert refused(server, group.stranger, group.id, group.main) == 404
    assert refused(server, group.owner, 999, group.main) == 404
    other = new_project(group.owner, name="Other")
    assert refused(server, group.owner, group.id, other["branch"]["id"]) == 404


def test_an_expired_session_does_not_get_in(server, group, fresh):
    with sqlite3.connect(fresh / "electroverse.db") as db:
        db.execute("UPDATE sessions SET expires_at = 1")
    assert refused(server, group.owner, group.id, group.main) == 401


def test_a_person_has_only_so_many_connections(server, group, sit, monkeypatch):
    monkeypatch.setattr(live, "MAX_CONNECTIONS", 2)
    first, second = sit(group.owner), sit(group.owner)
    assert refused(server, group.owner, group.id, group.main) == 429
    # The same page coming back takes its own place.
    again = sit(group.owner, client=second.client)
    assert second.closed() == live.REPLACED
    assert again.hello["seq"] == 0
    sit(group.editor)
    first.leave()


def test_hello_has_the_board_the_people_and_no_email_or_token(sit, group):
    owner = sit(group.owner)
    assert (owner.hello["role"], owner.board) == ("owner", group.draft())
    viewer = sit(group.viewer)
    people = owner.until("people", where=lambda m: len(m["people"]) == 2)["people"]
    assert [(p["name"], p["role"]) for p in people] == [("Abebe", "owner"), ("Dawit", "viewer")]
    assert people[0]["colour"] != people[1]["colour"]
    text = json.dumps([owner.hello, viewer.hello, people])
    assert "@" not in text and "email" not in text and "token" not in text and "invites" not in text


# ---- Changes ----

def test_a_change_reaches_everyone_on_the_branch_and_is_saved(sit, group):
    owner, editor, viewer, elsewhere = sit(group.owner), sit(group.editor), sit(group.viewer), sit(group.owner, group.branch)
    answer = editor.do(put("R1", value=2200))
    assert answer["revision"] == editor.hello["revision"] + 1
    for seat in (owner, viewer):
        assert seat.until("changed")["by"] == "Sara"
        assert seat.board == editor.board == group.draft()
    assert found(group.draft(), "R1")["part"]["value"] == 2200
    assert elsewhere.do(put("R1", value=5))["revision"] == elsewhere.hello["revision"] + 1  # nothing came in between
    assert found(group.draft(), "R1")["part"]["value"] == 2200


def test_every_kind_of_change(sit, group):
    seat = sit(group.editor)
    tran = {"type": "tran", "stop": 0.01, "step": 1e-5}
    seat.do(add("C1", kind="capacitor", value=1e-6, x=100), add("GND1", kind="ground"),
            {"op": "wire", "wire": wire("R1.a", "C1.a")}, {"op": "wire", "wire": wire("C1.b", "GND1.gnd")},
            {"op": "move", "id": "R1", "x": 40, "y": -20, "rotate": 90}, {"op": "analysis", "analysis": tran},
            {"op": "doc", "field": "aim", "text": "Charging"}, {"op": "doc", "field": "parts", "text": "- R1"})
    b = group.draft()
    assert names(b) == ["R1", "C1", "GND1"] and len(b["wires"]) == 2 and b["analysis"] == tran
    assert (found(b, "R1")["x"], found(b, "R1")["rotate"]) == (40, 90)
    assert (b["docs"]["aim"], b["docs"]["parts"]) == ("Charging", "- R1")
    # A wire is known by its two ends, in either order, and goes with a part it joins.
    seat.do({"op": "unwire", "wire": wire("C1.a", "R1.a")})
    assert len(group.draft()["wires"]) == 1
    seat.do({"op": "remove", "id": "GND1"}, {"op": "doc", "field": "parts", "text": None})
    b = group.draft()
    assert (names(b), b["wires"], b["docs"]["parts"]) == (["R1", "C1"], [], None)


def test_the_later_change_wins(sit, group):
    owner, editor = sit(group.owner), sit(group.editor)
    owner.send(put("R1", value=10))
    owner.until("changed")
    editor.send(put("R1", value=20))
    owner.until("changed", where=lambda m: m["by"] == "Sara")
    assert found(owner.board, "R1")["part"]["value"] == 20 == found(group.draft(), "R1")["part"]["value"]
    # Settings of the same part that do not clash are both kept.
    editor.do({"op": "move", "id": "R1", "x": 70, "y": 0, "rotate": 0})
    assert found(group.draft(), "R1") == {**part("R1", value=20), "x": 70}


def test_two_adds_of_one_name(sit, group):
    owner, editor = sit(group.owner), sit(group.editor)
    # Both saw a board with only R1, so both call theirs R2, and go on to wire and change it.
    mine = lambda value: [add("R2", value=value, x=value), put("R2", value=value + 1), {"op": "wire", "wire": wire("R2.a", "R1.a")}]
    owner.send(*mine(100))
    editor.send(*mine(200))
    answers = [s.until("changed", where=lambda m: m.get("seq") == 1) for s in (owner, editor)]
    assert sorted(a["added"][0] for a in answers) == ["R2", "R3"]
    b = group.draft()
    for answer, value in zip(answers, (101, 201)):
        name = answer["added"][0]
        assert found(b, name)["part"]["value"] == value
        assert wire(f"{name}.a", "R1.a") in b["wires"]
    # Everyone is told the settled names.
    last = max(a["revision"] for a in answers)
    for seat in (owner, editor):
        if seat.revision < last:
            seat.until("changed", where=lambda m: m["revision"] == last)
        assert seat.board == b


def test_a_part_never_lands_exactly_on_another(sit, group):
    seat = sit(group.editor)
    seat.do(add("C1", kind="capacitor", value=1e-6), add("C2", kind="capacitor", value=1e-6), add("C3", kind="capacitor", value=1e-6, x=500))
    assert [(p["x"], p["y"]) for p in group.draft()["parts"]] == [(0, 0), (30, 30), (60, 60), (500, 0)]
    assert seat.board == group.draft()
    seat.do(add("C4", kind="capacitor", value=1e-6, x=1e5, y=-1e5), add("C5", kind="capacitor", value=1e-6, x=1e5, y=-1e5))
    assert (found(group.draft(), "C5")["x"], found(group.draft(), "C5")["y"]) == (99970, -99970)


def test_the_source_of_a_sweep_follows_its_new_name(sit, group):
    sit(group.owner).do(add("V1", kind="sine", value=1, frequency=50))
    seat = sit(group.editor)
    ac = {"type": "ac", "source": "V1", "start": 1, "stop": 1000, "points": 10}
    assert seat.do(add("V1", kind="sine", value=2, frequency=50), {"op": "analysis", "analysis": ac})["added"] == ["V2"]
    assert group.draft()["analysis"]["source"] == "V2"


def test_changes_are_applied_in_order_and_everyone_ends_up_the_same(sit, group):
    seats = [sit(group.owner), sit(group.editor), sit(group.editor)]
    for n in range(20):
        for i, seat in enumerate(seats):
            seat.send(put("R1", value=100 * (i + 1) + n), add("C1", kind="capacitor", value=1e-6))
    last = 1 + seats[0].hello["revision"] - 1 + 60
    for seat in seats:
        seen = [seat.hello["revision"]]
        while seen[-1] < last:
            seen.append(seat.until("changed")["revision"])
        assert seen == list(range(seat.hello["revision"], last + 1))
    assert seats[0].board == seats[1].board == seats[2].board == group.draft()
    assert sorted(names(group.draft())) == sorted(["R1", *(f"C{n}" for n in range(1, 61))])


def test_a_change_to_what_is_gone_does_nothing(sit, group):
    seat = sit(group.editor)
    seat.do({"op": "remove", "id": "R1"})
    before = seat.revision
    answer = seat.do(put("R1", value=5), {"op": "move", "id": "R1", "x": 0, "y": 0, "rotate": 0}, {"op": "remove", "id": "R1"},
                     {"op": "wire", "wire": wire("R1.a", "R1.b")})
    assert (answer["ops"], answer["refused"], answer["revision"]) == ([], [], before)


def test_a_change_sent_twice_is_made_once(sit, group):
    first = sit(group.editor)
    answer = first.do(add("R1"))
    assert answer["added"] == ["R2"]
    first.leave()
    again = sit(group.editor, client=first.client)
    assert (again.hello["seq"], again.hello["added"]) == (1, ["R2"])
    repeated = again.do(add("R1"), seq=1)
    assert (repeated["added"], repeated["ops"]) == (["R2"], [])
    assert names(group.draft()) == ["R1", "R2"]
    # The number means nothing under someone else's name.
    assert sit(group.owner, client=first.client).hello["seq"] == 0


@pytest.mark.parametrize("change, words", [
    (put("R1", value=-5), "R1: the resistance should be at least 1 mΩ"),
    (put("R1", value="big"), "not understood"),
    (put("R1", value=float("nan")), ""),
    (put("R1", netlist="x"), "not understood"),
    ({"op": "add", "part": {**part("R2"), "x": 1e9}}, "not understood"),
    ({"op": "add", "part": {"part": {"id": "R 2; .include", "type": "resistor", "value": 1}, "x": 0, "y": 0, "rotate": 0}}, ""),
    ({"op": "add", "part": {"part": {"id": "Q1", "type": "bjt", "model": "../x"}, "x": 0, "y": 0, "rotate": 0}}, ""),
    ({"op": "add"}, ""), ({"op": "explode"}, ""), ("text", ""), (None, ""), ([], ""),
    ({"op": "doc", "field": "netlist", "text": "x"}, ""),
    ({"op": "doc", "field": "aim", "text": "\ud800"}, ""),
    ({"op": "doc", "field": "aim", "text": 5}, ""),
])
def test_a_change_that_breaks_a_rule_is_refused_and_the_rest_goes_ahead(sit, group, change, words):
    seat = sit(group.editor)
    answer = seat.do(change, put("R1", value=7))
    assert len(answer["refused"]) == 1 and words in answer["refused"][0]
    assert found(group.draft(), "R1") == part("R1", value=7) and names(group.draft()) == ["R1"]


def test_what_follows_a_refused_part_is_not_about_another_of_its_name(sit, group):
    seat = sit(group.editor)
    answer = seat.do(add("R1", value=-1), put("R1", value=99), {"op": "remove", "id": "R1"})
    assert answer["added"] == [None]
    assert group.draft()["parts"] == [part("R1")]


def test_a_full_board_takes_no_more(sit, group):
    seat = sit(group.editor)
    answer = seat.do(*[add("R1") for _ in range(101)])
    assert answer["added"].count(None) == 2 and "100 parts" in answer["refused"][0]
    assert len(group.draft()["parts"]) == 100


def test_a_board_too_large_to_store_is_refused_whole(sit, group):
    seat = sit(group.editor)
    fields = ("aim", "parts", "steps", "theory", "observations")
    answers = [seat.do({"op": "doc", "field": f, "text": "ሀ" * 5000}) for f in fields]
    assert [bool(a["refused"]) for a in answers] == [False] * 4 + [True]
    assert group.draft()["docs"]["observations"] == "" and group.draft()["docs"]["theory"]


def test_a_viewer_writes_nothing_even_by_message(sit, group):
    owner, viewer = sit(group.owner), sit(group.viewer)
    before = group.draft()
    answer = viewer.do(put("R1", value=5), {"op": "doc", "field": "aim", "text": "x"})
    assert answer["ops"] == [] and "owner" in answer["refused"][0]
    viewer.ws.send_json({"type": "write", "field": "aim"})
    owner.do(put("R1", value=6))
    viewer.until("changed")
    assert group.draft() == {**before, "parts": [part("R1", value=6)]}
    assert live.hub.rooms[group.main].writing == {}


# ---- Losing the right to be here ----

def test_a_removed_member_is_put_out_at_once(sit, group, monkeypatch):
    monkeypatch.setattr(live, "SWEEP_SECONDS", 60)  # so that it is the route that does it
    owner, editor = sit(group.owner), sit(group.editor)
    ok(group.owner.delete(f"{group.url}/members/{group.ids['Sara']}"))
    assert editor.closed(2) == live.REMOVED
    assert [p["name"] for p in owner.until("people", where=lambda m: len(m["people"]) == 1)["people"]] == ["Abebe"]
    assert [m["name"] for m in owner.until("project")["project"]["members"]] == ["Dawit"]


def test_the_database_is_asked_on_every_change(sit, group, fresh, monkeypatch):
    monkeypatch.setattr(live, "SWEEP_SECONDS", 60)
    editor, other = sit(group.editor), sit(group.owner)
    with sqlite3.connect(fresh / "electroverse.db") as db:  # behind the hub's back
        db.execute("UPDATE members SET role = 'viewer' WHERE user_id = ?", (group.ids["Sara"],))
    assert editor.do(put("R1", value=5))["refused"]
    with sqlite3.connect(fresh / "electroverse.db") as db:
        db.execute("DELETE FROM members WHERE user_id = ?", (group.ids["Sara"],))
    editor.send(put("R1", value=5))
    assert editor.closed(2) == live.REMOVED
    with sqlite3.connect(fresh / "electroverse.db") as db:
        db.execute("DELETE FROM sessions")
    other.send(put("R1", value=5))
    assert other.closed(2) == live.SIGNED_OUT


def test_a_new_role_takes_effect_at_once(sit, group):
    editor, viewer = sit(group.editor), sit(group.viewer)
    ok(group.owner.patch(f"{group.url}/members/{group.ids['Sara']}", json={"role": "viewer"}))
    ok(group.owner.patch(f"{group.url}/members/{group.ids['Dawit']}", json={"role": "editor"}))
    assert editor.until("role")["role"] == "viewer"
    assert viewer.until("role")["role"] == "editor"
    assert editor.do(put("R1", value=5))["refused"] and not viewer.do(put("R1", value=6))["refused"]


@pytest.mark.parametrize("how", ["sign out", "new password", "reset"])
def test_the_end_of_a_session_ends_the_connection(sit, group, how):
    seat, other = sit(group.editor), sit(group.owner)
    if how == "sign out":
        ok(group.editor.post("/api/account/signout"))
    elif how == "new password":
        ok(group.editor.post("/api/account/password", json={"current": "correct horse", "new": "battery staple"}))
    else:  # in a process of its own, as in production
        subprocess.run([sys.executable, "-m", "api.reset_password", "sara@example.com"], check=True, capture_output=True)
    assert seat.closed(4) == live.SIGNED_OUT
    assert not other.do(put("R1", value=5))["refused"]


def test_a_deleted_project_ends_every_connection(sit, group):
    seats = [sit(group.editor), sit(group.viewer)]
    ok(group.owner.delete(group.url))
    assert [s.closed(3) for s in seats] == [live.DELETED] * 2


# ---- Limits ----

def test_a_message_too_large_ends_the_connection(sit, group):
    seat = sit(group.editor)
    seat.ws.send_text("ሀ" * 30_000)  # fewer characters than the limit, more bytes
    assert seat.closed() == live.TOO_BIG


def test_too_many_messages_end_the_connection(sit, group):
    seat = sit(group.editor)
    for _ in range(live.MESSAGES[0] + 1):
        seat.ws.send_json({"type": "ping"})
    assert seat.closed() == live.TOO_FAST


@pytest.mark.parametrize("text", ["", "{", "[]", "5", '{"type": "hello"}', '{"type": "change", "seq": 0, "ops": [1]}',
                                  '{"type": "change", "seq": 1, "ops": []}', '{"type": "select", "parts": [5]}', "[" * 5000])
def test_nonsense_is_answered_and_does_no_harm(sit, group, text):
    seat = sit(group.editor)
    seat.ws.send_text(text)
    assert seat.until("error")
    assert not seat.do(put("R1", value=5))["refused"]


# ---- Changes by the ordinary routes ----

def test_other_routes_reach_the_live_board(sit, group):
    seat, elsewhere = sit(group.editor), sit(group.viewer, group.branch)
    seat.do(put("R1", value=5))
    project = lambda s, where: s.until("project", where=lambda m: where(m["project"]))

    ok(group.owner.post(f"{group.url}/versions", json={"branch": group.main, "name": "Five"}))
    for s in (seat, elsewhere):
        project(s, lambda p: p["versions"][0]["name"] == "Five")
    ok(group.owner.post(f"{group.url}/versions/{group.version}/restore", json={"branch": group.main}))
    message = seat.until("board")
    assert message["why"] == "Abebe restored “First”."
    assert found(seat.board, "R1")["part"]["value"] == 1000
    assert not seat.do(put("R1", value=6))["refused"]
    ok(group.owner.patch(group.url, json={"name": "Renamed"}))
    project(elsewhere, lambda p: p["name"] == "Renamed")
    ok(group.viewer.post(f"{group.url}/versions/{group.version}/comments", json={"text": "Good"}))
    project(seat, lambda p: p["versions"][-1]["comments"] == 1)


def test_a_merge_reaches_the_live_board(sit, group):
    seat, on_branch = sit(group.editor), sit(group.editor, group.branch)
    on_branch.do(put("R1", value=77))
    preview = ok(group.owner.get(f"{group.url}/branches/{group.branch}/merge"))
    ok(group.owner.post(f"{group.url}/branches/{group.branch}/merge",
                        json={"main": preview["main"]["revision"], "branch": preview["branch"]["revision"]}))
    assert "merged “idea”" in seat.until("board")["why"]
    assert found(seat.board, "R1")["part"]["value"] == 77


def test_the_old_save_never_overwrites_a_live_board(sit, group):
    seat = sit(group.editor)
    old = group.read()["branch"]
    seat.do(put("R1", value=5))
    save = lambda revision, content: group.owner.put(f"{group.url}/branches/{group.main}", json={"revision": revision, "board": content})
    assert save(old["revision"], board([part("R1", value=9)])).status_code == 409
    assert found(group.draft(), "R1")["part"]["value"] == 5
    # From what is there now it is a change like any other, and everyone gets it.
    now = group.read()["branch"]
    assert ok(save(now["revision"], board([part("R1", value=9)])))["shared"] is True
    assert "another page" in seat.until("board")["why"]
    # But not over what someone is writing.
    seat.ws.send_json({"type": "write", "field": "aim"})
    seat.until("writing")
    refusal = save(seat.revision, board([part("R1", value=9)], aim="Mine"))
    assert refusal.status_code == 409 and "Sara is writing" in refusal.json()["detail"]
    ok(save(seat.revision, board([part("R1", value=10)])))


def test_a_private_project_is_not_told_that_it_is_shared():
    owner = student("Abebe")
    made = new_project(owner)
    answer = ok(owner.put(f"/api/projects/{made['id']}/branches/{made['branch']['id']}", json={"revision": 1, "board": board()}))
    assert answer == {"revision": 2}


# ---- Who is here, and who is writing ----

def test_selections_are_shown_to_the_others(sit, group):
    owner, editor = sit(group.owner), sit(group.editor)
    editor.ws.send_json({"type": "select", "parts": ["R1"]})
    people = owner.until("people", where=lambda m: any(p["selected"] for p in m["people"]))["people"]
    assert [(p["name"], p["selected"]) for p in people] == [("Abebe", []), ("Sara", ["R1"])]
    editor.leave()
    owner.until("people", where=lambda m: len(m["people"]) == 1)


def test_one_writer_to_a_field(sit, group):
    owner, editor = sit(group.owner), sit(group.editor)
    write = lambda field, text: {"op": "doc", "field": field, "text": text}
    editor.ws.send_json({"type": "write", "field": "aim"})
    assert owner.until("writing")["writing"]["aim"]["name"] == "Sara"
    assert owner.do(write("aim", "Mine"))["refused"] == ["Sara is writing there."]
    assert not owner.do(write("steps", "Mine"))["refused"]  # another field; and writing takes it
    assert "steps" in editor.until("writing", where=lambda m: "steps" in m["writing"])["writing"]
    assert not editor.do(write("aim", "Hers"))["refused"]
    editor.ws.send_json({"type": "leave", "field": "aim"})
    owner.until("writing", where=lambda m: "aim" not in m["writing"])
    assert not owner.do(write("aim", "Mine"))["refused"]
    owner.leave()  # a lost connection lets go as well
    editor.until("writing", where=lambda m: not m["writing"])
    docs = group.draft()["docs"]
    assert (docs["aim"], docs["steps"]) == ("Mine", "Mine")


def test_a_field_is_let_go_when_the_writer_is_idle(sit, group, monkeypatch):
    monkeypatch.setattr(live, "IDLE_SECONDS", 0.6)
    owner, editor = sit(group.owner), sit(group.editor)
    editor.ws.send_json({"type": "write", "field": "aim"})
    owner.until("writing", where=lambda m: "aim" in m["writing"])
    for n in range(4):  # typing keeps it
        time.sleep(0.25)
        editor.do({"op": "doc", "field": "aim", "text": str(n)})
    assert "aim" in live.hub.rooms[group.main].writing
    owner.until("writing", where=lambda m: not m["writing"])


def test_sync_sends_the_whole_board(sit, group):
    seat = sit(group.viewer)
    seat.ws.send_json({"type": "sync"})
    assert seat.until("board")["board"] == group.draft()


def test_nothing_of_the_live_board_is_kept_when_everyone_has_left(sit, group):
    seat = sit(group.owner)
    seat.leave()
    time.sleep(0.5)
    assert not live.hub.connections and not live.hub.rooms and not live.hub.projects
    assert live.hub.sweeper is None or live.hub.sweeper.done()


# ---- Chat ----

def say(client, group, text):
    return client.post(f"{group.url}/chat", json={"text": text})


def test_a_message_reaches_everyone_whatever_branch_they_are_on(sit, group):
    seats = [sit(group.owner), sit(group.viewer, group.branch)]
    sent = ok(say(group.viewer, group, "  <b>Hello</b>\nall "))
    assert (sent["by"], sent["text"]) == ("Dawit", "<b>Hello</b>\nall")
    for seat in seats:
        assert seat.until("chat")["message"] == sent
    assert group.editor.delete(f"{group.url}/chat/{sent['id']}").status_code == 403
    ok(group.viewer.delete(f"{group.url}/chat/{sent['id']}"))
    assert seats[0].until("unchat")["id"] == sent["id"]
    assert group.viewer.delete(f"{group.url}/chat/{sent['id']}").status_code == 404
    assert "@" not in json.dumps(sent)


def test_a_message_hidden_by_an_admin_changes_in_open_chats(sit, group):
    seats = [sit(group.owner), sit(group.viewer, group.branch)]
    sent = ok(say(group.editor, group, "Something rude"))
    ok(group.viewer.post(f"{group.url}/chat/{sent['id']}/report", json={"reason": "Rude"}))
    roles.set_role("other@example.com", "admin", True)
    ok(group.stranger.post(f"/api/admin/messages/{sent['id']}", json={"action": "hide"}))
    for seat in seats:
        assert seat.until("rechat")["message"] == {**sent, "text": "", "hidden": True}
    ok(group.stranger.post(f"/api/admin/messages/{sent['id']}", json={"action": "unhide"}))
    assert seats[0].until("rechat")["message"] == sent


def test_the_chat_comes_a_hundred_at_a_time_and_keeps_five_hundred(group, fresh):
    with sqlite3.connect(fresh / "electroverse.db") as db:
        db.executemany("INSERT INTO messages (project_id, user_id, text, created_at) VALUES (?, ?, ?, 0)",
                       [(group.id, group.ids["Sara"], str(n)) for n in range(510)])
    ok(say(group.editor, group, "last"))
    page = ok(group.owner.get(f"{group.url}/chat"))
    assert len(page["messages"]) == 100 and page["messages"][-1]["text"] == "last" and page["older"]
    seen = page["messages"]
    while page["older"]:
        page = ok(group.owner.get(f"{group.url}/chat?before={seen[0]['id']}"))
        seen = page["messages"] + seen
    assert len(seen) == 500 and [m["text"] for m in seen[:2]] == ["11", "12"]


def test_unread_counts_what_others_wrote_since(group):
    unread = lambda client: ok(client.get(f"{group.url}/chat"))["unread"]
    first = ok(say(group.owner, group, "One"))
    ok(say(group.owner, group, "Two"))
    assert (unread(group.owner), unread(group.editor)) == (0, 2)
    assert ok(group.editor.put(f"{group.url}/chat/read", json={"message": first["id"]})) == {"unread": 1}
    ok(group.editor.put(f"{group.url}/chat/read", json={"message": first["id"] + 1}))
    assert ok(group.editor.put(f"{group.url}/chat/read", json={"message": first["id"]})) == {"unread": 0}  # never back


def test_a_message_has_text_and_a_limit(group):
    for text in ("", "  \n ", "x" * 1001, "\ud800", 5, None):
        body = json.dumps({"text": text})
        assert group.owner.post(f"{group.url}/chat", content=body, headers={"content-type": "application/json"}).status_code == 422
    ok(say(group.owner, group, "x" * 1000))


def test_chat_is_rate_limited(group):
    answers = [say(group.owner, group, "x").status_code for _ in range(21)]
    assert answers == [201] * 20 + [429]
    ok(say(group.viewer, group, "x"))


def test_another_origin_cannot_chat(group):
    assert group.owner.post(f"{group.url}/chat", json={"text": "x"}, headers={"Origin": "http://evil.example"}).status_code == 403
