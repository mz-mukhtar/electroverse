"""Merging a branch into main: the logic case by case, and then the routes."""

import pytest

from api import merging, projects
from api.merge import free_id, merge
from people import Group, board, fresh_limits, ok, part, wire


def ids(result):
    return [p["part"]["id"] for p in result.board["parts"]]


def value(result, name):
    return next(p["part"].get("value") for p in result.board["parts"] if p["part"]["id"] == name)


def asked(result):
    return [q["item"] for q in result.questions]


BASE = board([part("R1"), part("R2")], [wire("R1.b", "R2.a")], aim="Aim")
AC = {"type": "ac", "source": "VS1", "start": 1, "stop": 10, "points": 5}


def test_main_unchanged_takes_the_branch_as_it_is():
    branch = board([part("R2", value=5), part("C1", "capacitor", value=1e-6)], [wire("C1.a", "R2.b")], AC, aim="New", parts="list")
    result = merge(BASE, BASE, branch)
    assert (result.board, result.questions, result.renamed, result.dropped) == (branch, [], {}, [])


def test_a_change_on_one_side_only_is_taken():
    main = board([part("R1", value=5), part("R2"), part("L1", "inductor", value=1)], [wire("R1.b", "R2.a")], aim="Main's aim")
    branch = board([part("R1"), part("R2", x=90)], [], AC, aim="Aim", theory="Branch's theory")
    result = merge(BASE, main, branch)
    assert result.questions == []
    assert ids(result) == ["R1", "R2", "L1"]
    assert value(result, "R1") == 5 and result.board["parts"][1]["x"] == 90
    assert result.board["wires"] == []  # the branch took the wire off
    assert result.board["analysis"] == AC
    assert (result.board["docs"]["aim"], result.board["docs"]["theory"]) == ("Main's aim", "Branch's theory")


def test_the_same_change_on_both_sides_is_no_question():
    both = board([part("R1", value=5), part("C1", "capacitor", value=1)], aim="Same")
    assert merge(BASE, both, both).questions == []
    assert merge(BASE, both, both).board == both


def test_different_changes_to_a_part_are_a_question():
    main, branch = (board([part("R1", value=v), part("R2")], BASE["wires"], aim="Aim") for v in (5, 6))
    result = merge(BASE, main, branch)
    assert result.questions == [{"item": "part:R1", "main": part("R1", value=5), "branch": part("R1", value=6)}]
    assert value(merge(BASE, main, branch, {"part:R1": "main"}), "R1") == 5
    assert value(merge(BASE, main, branch, {"part:R1": "branch"}), "R1") == 6


@pytest.mark.parametrize("removed_on", ["main", "branch"])
def test_removed_on_one_side_and_changed_on_the_other(removed_on):
    without = board([part("R2")], aim="Aim")
    changed = board([part("R1", value=5), part("R2")], BASE["wires"], aim="Aim")
    main, branch = (without, changed) if removed_on == "main" else (changed, without)
    other = "branch" if removed_on == "main" else "main"
    result = merge(BASE, main, branch)
    assert result.questions == [{"item": "part:R1", removed_on: None, other: part("R1", value=5)}]
    gone = merge(BASE, main, branch, {"part:R1": removed_on})
    assert (ids(gone), gone.board["wires"]) == (["R2"], [])
    kept = merge(BASE, main, branch, {"part:R1": other})
    # Its wire went only because the part did, and comes back with it.
    assert (sorted(ids(kept)), kept.board["wires"]) == (["R1", "R2"], BASE["wires"])


def test_the_analysis_and_the_documentation_can_be_questions():
    main = board(BASE["parts"], BASE["wires"], {"type": "tran", "stop": 1, "step": 0.1}, aim="Main's", steps="Only main")
    branch = board(BASE["parts"], BASE["wires"], AC, aim="Branch's")
    result = merge(BASE, main, branch)
    assert asked(result) == ["analysis", "doc:aim"]
    assert result.questions[1] == {"item": "doc:aim", "main": {"text": "Main's"}, "branch": {"text": "Branch's"}}
    done = merge(BASE, main, branch, {"analysis": "branch", "doc:aim": "main"})
    assert done.board["analysis"] == AC
    assert (done.board["docs"]["aim"], done.board["docs"]["steps"]) == ("Main's", "Only main")


def test_a_wire_is_the_same_whichever_way_round():
    main = board([part("R1"), part("R2", value=7)], [wire("R1.b", "R2.a"), wire("R1.a", "R2.b")], aim="Aim")
    branch = board(BASE["parts"], [wire("R2.a", "R1.b"), wire("R2.b", "R1.a")], aim="Aim")
    result = merge(BASE, main, branch)
    assert (result.questions, len(result.board["wires"])) == ([], 2)


def test_two_new_parts_with_one_name_are_both_kept():
    main = board([*BASE["parts"], part("R3", value=3)], [*BASE["wires"], wire("R3.a", "R1.a")], aim="Aim")
    branch = board([*BASE["parts"], part("R3", value=33), part("R4", value=44)],
                   [*BASE["wires"], wire("R3.a", "R2.b"), wire("R3.b", "R4.a")], aim="Aim")
    result = merge(BASE, main, branch)
    assert (result.questions, result.renamed) == ([], {"R3": "R5"})  # R4 is the branch's own
    assert {n: value(result, n) for n in ids(result)} == {"R1": 1000, "R2": 1000, "R3": 3, "R4": 44, "R5": 33}
    assert result.board["wires"] == [*BASE["wires"], wire("R3.a", "R1.a"), wire("R5.a", "R2.b"), wire("R5.b", "R4.a")]
    assert result.branch["parts"][2]["part"]["id"] == "R5"


def test_the_same_new_part_on_both_sides_is_one_part():
    both = [*BASE["parts"], part("R3", value=3)]
    result = merge(BASE, board(both, aim="Main's"), board(both, aim="Aim"))
    assert (ids(result), result.renamed) == (["R1", "R2", "R3"], {})


def test_an_ac_source_that_is_renamed_is_still_the_one_swept():
    source = lambda volts: part("VS1", "sine", value=volts, frequency=50)
    main = board([*BASE["parts"], source(1)], BASE["wires"], aim="Aim")
    branch = board([*BASE["parts"], source(2)], BASE["wires"], AC, aim="Aim")
    result = merge(BASE, main, branch)
    assert result.renamed == {"VS1": "VS2"}
    assert result.board["analysis"]["source"] == "VS2"


def test_a_wire_to_a_part_that_is_gone_is_dropped_and_listed():
    main = board([part("R1")], aim="Aim")  # R2 removed
    branch = board([*BASE["parts"], part("C1", "capacitor", value=1)], [*BASE["wires"], wire("C1.a", "R2.b"), wire("C1.b", "R1.a")], aim="Aim")
    result = merge(BASE, main, branch)
    assert (result.questions, ids(result)) == ([], ["R1", "C1"])
    assert result.dropped == [wire("C1.a", "R2.b")]
    assert result.board["wires"] == [wire("C1.b", "R1.a")]


def test_a_wire_to_a_terminal_the_part_no_longer_has_is_dropped():
    base = board([part("U1", "opamp", model="LM741"), part("R1")])
    main = board(base["parts"], [wire("U1.vee", "R1.a")])
    branch = board([part("U1", "timer555", model="NE555"), part("R1")])
    result = merge(base, main, branch)
    assert (result.questions, result.dropped, result.board["wires"]) == ([], [wire("U1.vee", "R1.a")], [])


def test_without_a_known_start_every_difference_is_a_question():
    main = board([part("R1", value=5), part("R2"), part("R3")], [wire("R1.b", "R2.a")], aim="Main's")
    branch = board([part("R1"), part("R2"), part("C1", "capacitor", value=1)], [wire("C1.a", "R2.b")], AC, aim="Branch's")
    result = merge(None, main, branch)
    assert sorted(asked(result)) == sorted(
        ["part:R1", "part:R3", "part:C1", "wire:R1.b R2.a", "wire:C1.a R2.b", "analysis", "doc:aim"])
    everything = lambda side: merge(None, main, branch, {item: side for item in asked(result)}).board
    assert everything("main") == main
    assert {k: sorted(map(str, v)) for k, v in everything("branch").items()} == {k: sorted(map(str, v)) for k, v in branch.items()}
    # A part left out takes the wire that was picked along with it.
    mixed = merge(None, main, branch, {**{item: "branch" for item in asked(result)}, "part:C1": "main"})
    assert mixed.dropped == [wire("C1.a", "R2.b")]


@pytest.mark.parametrize("wanted, taken, free", [
    ("R3", {"R3"}, "R1"), ("R3", {"R1", "R2", "R3", "R4"}, "R5"), ("mine", {"mine"}, "mine1"), ("7", {"7"}, "1"),
    ("x" * 32, {"x" * 32}, "x" * 31 + "1")])
def test_free_names(wanted, taken, free):
    assert free_id(wanted, taken) == free


# ---- The routes ----

@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)


@pytest.fixture
def group():
    return Group()  # main and the branch "idea" both have R1


def preview(group, branch=None):
    return ok(group.owner.get(f"{group.url}/branches/{branch or group.branch}/merge"))


def do(group, shown, picks=None, branch=None):
    return group.owner.post(f"{group.url}/branches/{branch or group.branch}/merge", json={
        "main": shown["main"]["revision"], "branch": shown["branch"]["revision"], "picks": picks or {}})


def test_a_merge_keeps_main_as_a_version_first(group):
    group.save(board([part("R1", value=5)]), group.branch)
    shown = preview(group)
    assert (shown["known_start"], shown["questions"]) == (True, [])
    assert shown["branch"]["board"] == board([part("R1", value=5)])
    done = ok(do(group, shown))
    assert done["project"]["branch"]["board"] == board([part("R1", value=5)])
    assert done["project"]["branch"]["name"] == "main"
    first = done["project"]["versions"][0]
    assert (first["name"], first["by"], first["branch"]) == ("Before merging idea", "Abebe", group.main)
    assert ok(group.owner.get(f"{group.url}/versions/{first['id']}"))["board"] == board([part("R1")])


def test_merging_again_brings_only_later_changes(group):
    group.save(board([part("R1"), part("C1", "capacitor", value=1)]), group.branch)
    ok(do(group, preview(group)))
    # Main moves on, and undoes what came from the branch.
    group.save(board([part("R1", value=9)]))
    assert ok(do(group, preview(group)))["project"]["branch"]["board"] == board([part("R1", value=9)])
    group.save(board([part("R1"), part("C1", "capacitor", value=1), part("L1", "inductor", value=1)]), group.branch)
    merged = ok(do(group, preview(group)))["project"]["branch"]["board"]
    assert [p["part"]["id"] for p in merged["parts"]] == ["R1", "L1"]
    assert merged["parts"][0]["part"]["value"] == 9


def test_a_renamed_part_keeps_its_new_name_on_the_branch(group):
    group.save(board([part("R1"), part("R2", value=22)]))
    group.save(board([part("R1"), part("R2", value=33)]), group.branch)
    done = ok(do(group, preview(group)))
    assert done["renamed"] == {"R2": "R3"}
    # So that a later change to it, and a wire, go to that part and not to main's R2.
    now = group.draft(group.branch)
    assert [p["part"]["id"] for p in now["parts"]] == ["R1", "R3"]
    group.save({**now, "wires": [wire("R3.a", "R1.a")]}, group.branch)
    shown = preview(group)
    assert (shown["questions"], shown["renamed"]) == ([], {})
    assert ok(do(group, shown))["project"]["branch"]["board"]["wires"] == [wire("R3.a", "R1.a")]


def test_nothing_is_saved_until_everything_is_picked(group):
    group.save(board([part("R1", value=5)], aim="main"))
    group.save(board([part("R1", value=6)], aim="branch"), group.branch)
    shown, before = preview(group), group.read()
    assert [q["item"] for q in shown["questions"]] == ["part:R1", "doc:aim"]
    for picks in ({}, {"part:R1": "main"}, {"part:R1": "main", "doc:aim": "main", "part:R7": "main"}):
        assert do(group, shown, picks).status_code == 400
    assert do(group, shown, {"part:R1": "neither", "doc:aim": "main"}).status_code == 422
    assert group.read() == before
    merged = ok(do(group, shown, {"part:R1": "branch", "doc:aim": "main"}))["project"]["branch"]["board"]
    assert (merged["parts"][0]["part"]["value"], merged["docs"]["aim"]) == (6, "main")


@pytest.mark.parametrize("moved", ["main", "branch"])
def test_a_side_that_changed_since_it_was_shown_is_409(group, moved):
    shown = preview(group)
    group.save(board([part("R1", value=5)]), getattr(group, moved), group.editor)
    before = group.read()
    assert do(group, shown).status_code == 409
    assert group.read() == before


def test_the_result_must_pass_the_checks_of_a_save(group, monkeypatch):
    many = lambda letter: [part(f"{letter}{i}") for i in range(60)]
    group.save(board([part("R1"), *many("A")]))
    group.save(board([part("R1"), *many("B")]), group.branch)
    before = group.read()
    response = do(group, preview(group))
    assert response.status_code == 400
    assert response.json()["detail"] == "The merged board would have too many parts: it can hold 100."
    group.save(board([part("R1")], aim="ሀ" * 5000, steps="ሀ" * 5000, theory="ሀ" * 3000))
    group.save(board([part("R1")], observations="ሀ" * 5000, parts="ሀ" * 5000), group.branch)
    assert "too large" in do(group, preview(group)).json()["detail"]
    # Nor does it go ahead without room for the version.
    group.save(board())
    monkeypatch.setattr(projects, "MAX_VERSIONS", 1)
    response = do(group, preview(group), {"part:R1": "main"} if preview(group)["questions"] else {})
    assert response.status_code == 400 and "versions" in response.json()["detail"]
    assert group.read()["versions"] == before["versions"]
    assert group.draft() == board()


def test_main_cannot_be_merged_into_itself(group):
    assert group.owner.get(f"{group.url}/branches/{group.main}/merge").status_code == 400


def test_a_branch_from_a_branch_brings_what_main_never_had(group):
    # "idea" gets C1; "second" starts from there and gets L1. Main has neither.
    group.save(board([part("R1"), part("C1", "capacitor", value=1)]), group.branch)
    saved = ok(group.owner.post(f"{group.url}/versions", json={"branch": group.branch, "name": "On idea"}))["versions"][0]["id"]
    second = ok(group.owner.post(f"{group.url}/branches", json={"name": "second", "version": saved}))["branch"]["id"]
    group.save(board([part("R1"), part("C1", "capacitor", value=1), part("L1", "inductor", value=1)]), second)
    group.save(board([part("R1", value=9)]))
    merged = ok(do(group, preview(group, second), branch=second))["project"]["branch"]["board"]
    assert [p["part"]["id"] for p in merged["parts"]] == ["R1", "C1", "L1"]


def test_an_old_branch_has_no_starting_point(group):
    from api import db
    with db.connect() as connection:
        connection.execute("UPDATE branches SET base = NULL")
    group.save(board([part("R1"), part("R2")]), group.branch)
    shown = preview(group)
    assert (shown["known_start"], [q["item"] for q in shown["questions"]]) == (False, ["part:R2"])
    ok(do(group, shown, {"part:R2": "branch"}))
    assert preview(group)["known_start"] is True


def test_the_limits_are_those_of_a_save():
    assert merging.MAX_STORED < 64 * 1024
