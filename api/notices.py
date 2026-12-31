"""What the ordinary routes tell the live boards, without knowing how those work.

live.py puts its hub here. The routes run in threads of their own, so each of
these only leaves word for the event loop.
"""

hub = None


def changed(project_id: int, branch_id: int | None = None, why: str | None = None) -> None:
    """Something about a project was changed: call it once that is committed. `why` is for those on the branch."""
    if hub:
        hub.leave_word(lambda: hub.refresh(project_id, {branch_id: why}))


def tell(project_id: int, message: dict) -> None:
    """Sends one message to everyone who has the project open."""
    if hub:
        hub.leave_word(lambda: hub.tell(project_id, message))


def writers(branch_id: int, user_id: int) -> dict[str, str]:
    """The documentation fields someone else is writing in, with their names."""
    return hub.writers(branch_id, user_id) if hub else {}
