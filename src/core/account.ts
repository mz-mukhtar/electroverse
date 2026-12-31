// The account requests. The session itself is in a cookie that scripts cannot read.
import { ApiError, post } from "./simulate";

export interface User {
  name: string;
  email: string;
  /** Roles, for what the pages show. The server checks them itself. */
  admin?: true;
  instructor?: true;
}

type Who = { user: User | null };

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new ApiError(`No answer (HTTP ${response.status})`, response.status);
  return response.json();
}

export const currentUser = async () => (await get<Who>("/api/account/me")).user;
export const features = () => get<{ explain: boolean; attemptLog: boolean }>("/api/features");

const send = async (action: string, content: object, failure: string) =>
  (await post<Who>(`/api/account/${action}`, content, failure)).user;

export const signUp = (name: string, email: string, password: string) =>
  send("signup", { name, email, password }, "You could not be signed up");
export const signIn = (email: string, password: string) =>
  send("signin", { email, password }, "You could not be signed in");
export const signOut = () => send("signout", {}, "You could not be signed out");
export const changePassword = (current: string, next: string) =>
  send("password", { current, new: next }, "The password could not be changed");
