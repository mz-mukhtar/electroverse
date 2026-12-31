import { useContext, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { changePassword, signIn, signOut, signUp } from "../../core/account";
import { ApiError } from "../../core/simulate";
import { SessionContext } from "../session";
import "./account.css";

const PASSWORD = { type: "password", required: true, maxLength: 256 } as const;
const NEW_PASSWORD = { ...PASSWORD, minLength: 8, autoComplete: "new-password" } as const;

function Field({ label, note, ...input }: { label: string; note?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input {...input} />
      {note && <small>{note}</small>}
    </label>
  );
}

/** A form that sends its fields, waits, and shows what the server refused. */
function Form({ button, send, children }: {
  button: string;
  send: (field: (name: string) => string, form: HTMLFormElement) => Promise<void>;
  children: ReactNode;
}) {
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setWaiting(true);
    setFailure(undefined);
    try {
      await send((name) => String(values.get(name) ?? ""), form);
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : "The server could not be reached.");
    } finally {
      setWaiting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {children}
      {failure && <p className="error" role="alert">{failure}</p>}
      <button className="run" disabled={waiting}>{waiting ? "Please wait…" : button}</button>
    </form>
  );
}

function SignedIn({ name }: { name: string }) {
  return (
    <>
      <h1>You are signed in</h1>
      <p>Signed in as {name}. <a href="#/account">Your account</a></p>
    </>
  );
}

export function SignInPage() {
  const { user, setUser } = useContext(SessionContext);
  if (user) return <SignedIn name={user.name} />;
  return (
    <>
      <h1>Sign in</h1>
      <Form button="Sign in" send={async (field) => {
        setUser(await signIn(field("email"), field("password")));
        window.location.hash = "#/";
      }}>
        <Field label="Email" name="email" type="email" autoComplete="username" required maxLength={254} />
        <Field label="Password" name="password" {...PASSWORD} autoComplete="current-password" />
      </Form>
      <p>No account yet? <a href="#/signup">Sign up</a></p>
      <p><small>Forgotten your password? Ask whoever runs this server to reset it.</small></p>
    </>
  );
}

export function SignUpPage() {
  const { user, setUser } = useContext(SessionContext);
  if (user) return <SignedIn name={user.name} />;
  return (
    <>
      <h1>Sign up</h1>
      <p>An account is optional: every page works without one.</p>
      <Form button="Sign up" send={async (field) => {
        setUser(await signUp(field("name"), field("email"), field("password")));
        window.location.hash = "#/";
      }}>
        <Field label="Name" name="name" autoComplete="name" required maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="username" required maxLength={254} />
        <Field label="Password" name="password" {...NEW_PASSWORD} note="At least 8 characters." />
      </Form>
      <p>Already have an account? <a href="#/signin">Sign in</a></p>
    </>
  );
}

export function AccountPage() {
  const { user, setUser } = useContext(SessionContext);
  const [changed, setChanged] = useState(false);
  const [failure, setFailure] = useState<string>();

  if (user === undefined) return <p>Loading…</p>;
  if (!user) return <SignInPage />;

  async function leave() {
    setFailure(undefined);
    try {
      setUser(await signOut());
      window.location.hash = "#/";
    } catch {
      setFailure("You could not be signed out. Try again.");
    }
  }

  return (
    <>
      <h1>Your account</h1>
      <p><strong>{user.name}</strong><br />{user.email}</p>
      <button onClick={leave}>Sign out</button>
      {failure && <p className="error" role="alert">{failure}</p>}

      <h2>Change your password</h2>
      <Form button="Change password" send={async (field, form) => {
        setChanged(false);
        try {
          setUser(await changePassword(field("current"), field("new")));
        } catch (e) {
          // The session has ended, after a reset for instance.
          if (e instanceof ApiError && e.status === 401) setUser(null);
          throw e;
        }
        form.reset();
        setChanged(true);
      }}>
        {/* So that password managers know whose password this is. */}
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Field label="Current password" name="current" {...PASSWORD} autoComplete="current-password" />
        <Field label="New password" name="new" {...NEW_PASSWORD} note="At least 8 characters." />
      </Form>
      {changed && <p role="status">Your password is changed. You are signed out everywhere else.</p>}
    </>
  );
}
