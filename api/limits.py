"""Limits on requests: the size of a body, and how often one may be made."""

import math
import os
import threading
import time
from collections import deque

from fastapi import HTTPException, Request
from starlette.responses import JSONResponse


class BodyLimit:
    """Rejects oversized request bodies before they are parsed."""

    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        messages, size = [], 0
        while True:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            if size > self.max_bytes:
                response = JSONResponse({"detail": "Request is too large", "code": "too-large"}, status_code=413)
                return await response(scope, receive, send)
            if not message.get("more_body"):
                break

        async def replay():
            return messages.pop(0) if messages else await receive()

        await self.app(scope, replay, send)


class RateLimit:
    """At most `calls` in any `seconds`, per key. Kept in memory."""

    def __init__(self, calls: int, seconds: float, clock=time.monotonic):
        self.calls, self.seconds, self.clock = calls, seconds, clock
        self.seen: dict[str, deque] = {}

    def wait(self, key: str) -> float:
        """Seconds until `key` may call again; 0 if it may now."""
        now = self.clock()
        for other in [k for k, times in self.seen.items() if times[-1] <= now - self.seconds]:
            del self.seen[other]
        times = self.seen.get(key, deque())
        while times and times[0] <= now - self.seconds:
            times.popleft()
        return times[0] + self.seconds - now if len(times) >= self.calls else 0

    def record(self, key: str) -> None:
        self.seen.setdefault(key, deque()).append(self.clock())


_turns = threading.Lock()


def take_turn(checks: list[tuple[RateLimit, str]], refusal: str) -> None:
    """Counts one call against every (limit, key), or against none and raises 429."""
    with _turns:
        longest = max(limit.wait(key) for limit, key in checks)
        if longest > 0:
            raise HTTPException(429, refusal, headers={"Retry-After": str(math.ceil(longest))})
        for limit, key in checks:
            limit.record(key)


def client_of(request: Request) -> str:
    """The address to limit by: the connection's, or behind a trusted proxy the one the proxy saw."""
    if os.environ.get("TRUST_PROXY") == "1":
        # A proxy appends the address it saw as the last entry; anything before it came from the client.
        forwarded = ",".join(request.headers.getlist("x-forwarded-for")).split(",")[-1].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "unknown"
