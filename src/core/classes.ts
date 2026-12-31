// Classes, assignments and what is handed in. See api/classes.py.

import type { Drawing, ProjectBoard } from "./board";
import { request } from "./projects";

export interface Taught { id: number; name: string; students: number; waiting: number }
export interface Attended { id: number; name: string; instructor: string }

export interface Assignment {
  id: number;
  title: string;
  instructions: string;
  /** In seconds, or null when there is no hurry. */
  due_at: number | null;
}
export interface Submission {
  id: number;
  /** The project's name when it was handed in. */
  title: string;
  /** Counts the times it was handed in. */
  revision: number;
  submitted_at: number;
  late: boolean;
  reviewed_at: number | null;
  feedback: string | null;
  mark: number | null;
}

/** A class as its instructor sees it. */
export interface InstructorView {
  role: "instructor";
  id: number;
  name: string;
  instructor: string;
  invite: { expires_at: number } | null;
  students: { id: number; name: string; email: string; joined_at: number }[];
  assignments: (Assignment & { reference: boolean; submitted: number; reviewed: number })[];
}
/** And as a student does: their own work, and nobody else. */
export interface StudentView {
  role: "student";
  id: number;
  name: string;
  instructor: string;
  you: number;
  assignments: (Assignment & { submission: Submission | null })[];
}
export type ClassView = InstructorView | StudentView;

export interface AssignmentView extends Assignment {
  reference: boolean;
  class: { id: number; name: string };
  students: { id: number; name: string; email: string; left: boolean; submission: Submission | null }[];
}
export interface SubmissionView extends Submission {
  by: string;
  role: ClassView["role"];
  board: ProjectBoard;
  assignment: Assignment;
  class: { id: number; name: string };
}
/** A saved version of a project. */
export interface Saved { project: number; version: number }

const at = (id: number, rest = "") => `/api/classes/${id}${rest}`;

export const listClasses = () => request<{ teaching: Taught[]; attending: Attended[] }>("GET", "/api/classes");
export const createClass = (name: string) => request<InstructorView>("POST", "/api/classes", { name });
export const getClass = (id: number) => request<ClassView>("GET", at(id));
export const deleteClass = (id: number) => request<object>("DELETE", at(id));
export const inviteToClass = (id: number) => request<InstructorView & { token: string }>("POST", at(id, "/invite"));
export const switchOffClassInvite = (id: number) => request<InstructorView>("DELETE", at(id, "/invite"));
export const leaveClass = (id: number, you: number) => request<object>("DELETE", at(id, `/students/${you}`));
export const removeStudent = (id: number, student: number) => request<InstructorView>("DELETE", at(id, `/students/${student}`));
export const lookAtClass = (token: string) =>
  request<{ class: string; instructor: string; member: number | null }>("POST", "/api/class-invites/look", { token });
export const joinClass = (token: string) => request<{ id: number }>("POST", "/api/class-invites/join", { token });

export const addAssignment = (id: number, assignment: Omit<Assignment, "id"> & { reference: Saved | null }) =>
  request<InstructorView>("POST", at(id, "/assignments"), assignment);
export const getAssignment = (id: number, assignment: number) => request<AssignmentView>("GET", at(id, `/assignments/${assignment}`));
export const deleteAssignment = (id: number, assignment: number) => request<InstructorView>("DELETE", at(id, `/assignments/${assignment}`));
export const getCircuits = (id: number, assignment: number) =>
  request<{ reference: Drawing | null; circuits: Drawing[] }>("GET", at(id, `/assignments/${assignment}/circuits`));

export const submitWork = (id: number, assignment: number, saved: Saved) =>
  request<StudentView>("PUT", at(id, `/assignments/${assignment}/submission`), saved);
export const getSubmission = (id: number, submission: number) => request<SubmissionView>("GET", at(id, `/submissions/${submission}`));
export const reviewWork = (id: number, submission: number, review: { revision: number; feedback: string; mark: number | null }) =>
  request<SubmissionView>("PUT", at(id, `/submissions/${submission}/review`), review);
