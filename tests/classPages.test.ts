// @vitest-environment jsdom
// The class pages, for an instructor and for a student, with a stand-in server.
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { noDocs } from "../src/core/board";
import { AssignmentPage } from "../src/ui/classes/AssignmentPage";
import { ClassesPage, JoinClassPage } from "../src/ui/classes/ClassesPage";
import { ClassPage } from "../src/ui/classes/ClassPage";
import { SubmissionPage } from "../src/ui/classes/SubmissionPage";
import { isWorkPage, parseRoute } from "../src/ui/route";
import { button, mount, page, press, server, settle, submit, unmount, USER } from "./pageKit";

afterEach(unmount);

const TEACHER = { ...USER, instructor: true as const };
const R1 = { part: { id: "R1", type: "resistor", value: 7 }, x: 0, y: 0, rotate: 0 };
const BOARD = { parts: [R1], wires: [], analysis: { type: "op" }, docs: { ...noDocs, aim: "My aim" } };
const TASK = { id: 5, title: "Divider", instructions: "Halve 5 V.", due_at: 1_700_000_000 };
const DONE = { id: 9, title: "Hanna's divider", revision: 2, submitted_at: 1_600_000_000, late: false, reviewed_at: null, feedback: null, mark: null };
const TAUGHT = {
  role: "instructor", id: 3, name: "Circuits 1", instructor: "Abebe", invite: null,
  students: [{ id: 11, name: "Hanna", email: "hanna@example.com", joined_at: 1 }], assignments: [{ ...TASK, reference: true, submitted: 1, reviewed: 0 }],
};
const ATTENDED = { role: "student", id: 3, name: "Circuits 1", instructor: "Abebe", you: 11, assignments: [{ ...TASK, submission: null as object | null }] };
const choose = async (label: string, value: string) => {
  const select = [...page.querySelectorAll("label")].find((l) => l.textContent!.startsWith(label))!.querySelector("select")!;
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
};

it("has addresses for classes, assignments, submissions and links", () => {
  const at = (hash: string) => parseRoute(hash, false);
  expect(at("#/classes")).toEqual({ page: "classes" });
  expect(at("#/classes/3")).toEqual({ page: "classes", id: 3 });
  expect(at("#/classes/3/assignments/5")).toEqual({ page: "classes", id: 3, assignment: 5 });
  expect(at("#/classes/3/submissions/9")).toEqual({ page: "classes", id: 3, submission: 9 });
  expect(at("#/classes/join/a_B-c")).toEqual({ page: "classes", join: "a_B-c" });
  expect(at("#/classes/3/other/9")).toEqual({ page: "classes", id: 3 });
  expect(isWorkPage(at("#/classes/3"))).toBe(true);
});

describe("the list and joining", () => {
  it("offers a new class to instructors only", async () => {
    server({ "GET /api/classes": () => [200, { teaching: [], attending: [{ id: 3, name: "Circuits 1", instructor: "Abebe" }] }] });
    await mount(createElement(ClassesPage));
    expect(page.querySelector("form")).toBeNull();
    expect(page.querySelector(".rows a")!.getAttribute("href")).toBe("#/classes/3");
    await unmount();
    const asked = server({ "GET /api/classes": () => [200, { teaching: [{ id: 4, name: "Two", students: 1, waiting: 2 }], attending: [] }], "POST /api/classes": () => [201, TAUGHT] });
    await mount(createElement(ClassesPage), TEACHER);
    expect(page.textContent).toContain("1 student, 2 to review");
    await submit({ name: "Circuits 1" });
    expect(asked[1]).toEqual(["POST /api/classes", { name: "Circuits 1" }]);
    expect(window.location.hash).toBe("#/classes/3");
  });

  it("says before joining what the instructor will see", async () => {
    const asked = server({
      "POST /api/class-invites/look": () => [200, { class: "Circuits 1", instructor: "Abebe", member: null }], "POST /api/class-invites/join": () => [200, { id: 3 }] });
    await mount(createElement(JoinClassPage, { token: "t" }));
    expect(page.textContent).toContain(`your name, your email (${USER.email}) and what you submit, and nothing else`);
    expect(asked).toHaveLength(1);
    await press("Join");
    expect(window.location.hash).toBe("#/classes/3");
  });
});

describe("a class for a student", () => {
  const projects = [{ id: 1, name: "Mine", role: "owner" }, { id: 2, name: "Only to look at", role: "viewer" }].map((p) => ({ ...p, updated_at: 0, owner: "x" }));

  it("hands in a saved version, and shows nobody else", async () => {
    const asked = server({
      "GET /api/classes/3": () => [200, ATTENDED], "GET /api/projects": () => [200, { projects }],
      "GET /api/projects/1": () => [200, { id: 1, versions: [{ id: 21, name: "Final" }, { id: 20, name: "First" }], branch: { id: 1, board: BOARD } }],
      "PUT /api/classes/3/assignments/5/submission": () => [200, { ...ATTENDED, assignments: [{ ...TASK, submission: { ...DONE, late: true } }] }],
    });
    await mount(createElement(ClassPage, { id: 3 }));
    expect(page.textContent).toContain("Not submitted");
    expect(page.textContent).not.toContain("Students");
    await press("Submit a project");
    expect([...page.querySelectorAll("option")].map((o) => o.textContent)).toEqual(["Choose one", "Mine"]);
    expect(button("Submit").disabled).toBe(true);
    await choose("Project", "1");
    await submit({});
    expect(asked.at(-1)).toEqual(["PUT /api/classes/3/assignments/5/submission", { project: 1, version: 21 }]);
    expect(page.querySelector(".standing")!.textContent).toBe("Late");
    expect(button("Submit again")).toBeDefined();
  });

  it("shows the review, and then takes nothing more", async () => {
    server({ "GET /api/classes/3": () => [200, { ...ATTENDED, assignments: [{ ...TASK, submission: { ...DONE, reviewed_at: 1, feedback: "Well done", mark: 0 } }] }] });
    await mount(createElement(ClassPage, { id: 3 }));
    expect(page.querySelector(".feedback")!.textContent).toBe("0 out of 100Well done");
    expect(button("Submit again")).toBeUndefined();
  });

  it("says when leaving that the work stays", async () => {
    const confirm = vi.fn((_: string) => true);
    const asked = server({ "GET /api/classes/3": () => [200, ATTENDED], "DELETE /api/classes/3/students/11": () => [200, { left: true }] });
    vi.stubGlobal("confirm", confirm);
    await mount(createElement(ClassPage, { id: 3 }));
    await press("Leave this class");
    expect(confirm.mock.calls[0][0]).toContain("What you have submitted stays with the class");
    expect(asked.at(-1)![0]).toBe("DELETE /api/classes/3/students/11");
    expect(window.location.hash).toBe("#/classes");
  });
});

describe("a class for its instructor", () => {
  it("makes a link, sets work and asks before deleting", async () => {
    const confirm = vi.fn((_: string) => false);
    const asked = server({
      "GET /api/classes/3": () => [200, TAUGHT],
      "POST /api/classes/3/invite": () => [201, { ...TAUGHT, invite: { expires_at: 1_700_000_000 }, token: "secret" }],
      "POST /api/classes/3/assignments": () => [201, TAUGHT],
    });
    vi.stubGlobal("confirm", confirm);
    await mount(createElement(ClassPage, { id: 3 }), TEACHER);
    expect(page.textContent).toContain("hanna@example.com");
    expect(page.textContent).toContain("1 of 1 submitted, 0 reviewed");
    await press("Make a link");
    expect(page.querySelector<HTMLInputElement>(".made input")!.value).toMatch(/#\/classes\/join\/secret$/);
    await submit({ title: "New", instructions: "Do it", due: "2030-01-02T10:00" }, page.querySelector<HTMLFormElement>(".assignment-form")!);
    expect(asked.at(-1)).toEqual(["POST /api/classes/3/assignments", {
      title: "New", instructions: "Do it", due_at: new Date("2030-01-02T10:00").getTime() / 1000, reference: null }]);
    await press("Delete this class");
    expect(confirm.mock.calls[0][0]).toContain("everything the students submitted");
    expect(asked.some(([what]) => what.startsWith("DELETE"))).toBe(false);
  });

  it("refuses a reference that Check circuit finds something in, before sending it", async () => {
    const asked = server({
      "GET /api/classes/3": () => [200, TAUGHT], "GET /api/projects": () => [200, { projects: [{ id: 1, name: "Mine", role: "owner" }, { id: 2, name: "Shared", role: "editor" }] }],
      "GET /api/projects/1": () => [200, { id: 1, versions: [{ id: 21, name: "Final" }] }], "GET /api/projects/1/versions/21": () => [200, { id: 21, board: BOARD }],
    });
    await mount(createElement(ClassPage, { id: 3 }), TEACHER);
    await act(async () => page.querySelector<HTMLElement>('.assignment-form input[type="checkbox"]')!.click());
    await settle();
    expect(page.textContent).not.toContain("Shared");
    await choose("Project", "1");
    await submit({ title: "New" }, page.querySelector<HTMLFormElement>(".assignment-form")!);
    expect(page.querySelector('[role="alert"]')!.textContent).toBe("A reference circuit needs a ground.");
    expect(asked.some(([what]) => what.startsWith("POST"))).toBe(false);
  });

  it("lists where each student stands and counts common errors", async () => {
    server({
      "GET /api/classes/3/assignments/5": () => [200, { ...TASK, reference: false, class: { id: 3, name: "Circuits 1" }, students: [
        { id: 11, name: "Hanna", email: "h@example.com", left: false, submission: { ...DONE, reviewed_at: 1, late: true, mark: 80 } },
        { id: 12, name: "Yonas", email: "y@example.com", left: false, submission: null },
        { id: 13, name: "Gone", email: "g@example.com", left: true, submission: DONE }] }],
      "GET /api/classes/3/assignments/5/circuits": () => [200, { reference: null, circuits: [BOARD, BOARD] }],
    });
    await mount(createElement(AssignmentPage, { group: 3, id: 5 }), TEACHER);
    const cells = [...page.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(cells[0]).toContain("Reviewed (late)");
    expect(cells[1]).toContain("Not submitted");
    expect(cells[2]).toContain("left the class");
    expect(page.textContent).toContain("errors in what was submitted, not every attempt");
    await press("Count common errors");
    const row = page.querySelector('[aria-label="Common errors"] tbody tr')!;
    expect(row.querySelector("a")!.getAttribute("href")).toMatch(/^#\/help\//);
    expect(row.lastElementChild!.textContent).toBe("2");
  });
});

describe("a submission", () => {
  const WORK = { ...DONE, by: "Hanna", role: "instructor", board: BOARD, assignment: TASK, class: { id: 3, name: "Circuits 1" } };

  it("is read, run and reviewed by the instructor, not changed", async () => {
    let refuse = true;
    const asked = server({
      "GET /api/classes/3/submissions/9": () => [200, WORK],
      "PUT /api/classes/3/submissions/9/review": (body) => (refuse ? [409, { detail: "A newer version." }] : [200, { ...WORK, ...body, reviewed_at: 5 }]),
    });
    await mount(createElement(SubmissionPage, { group: 3, id: 9 }), TEACHER);
    expect(button("Run circuit")).toBeDefined();
    expect(page.querySelector(".palette")).toBeNull();
    expect(page.querySelector("#panel-docs")!.textContent).toContain("Aim");
    await submit({ feedback: "Good", mark: "80" });
    expect(asked.at(-1)![1]).toEqual({ revision: 2, feedback: "Good", mark: 80 });
    expect(button("Load it")).toBeDefined();
    refuse = false;
    await submit({ feedback: "Good", mark: "" });
    expect(asked.at(-1)![1]).toEqual({ revision: 2, feedback: "Good", mark: null });
    expect(page.querySelector('.assignment-form [role="status"]')!.textContent).toBe("Saved.");
  });

  it("shows its student the feedback", async () => {
    server({ "GET /api/classes/3/submissions/9": () => [200, { ...WORK, role: "student", reviewed_at: 1, feedback: "Check R1", mark: null }] });
    await mount(createElement(SubmissionPage, { group: 3, id: 9 }));
    expect(page.querySelector("#panel-review")!.textContent).toBe("Check R1");
    expect(page.querySelector("form")).toBeNull();
  });
});
