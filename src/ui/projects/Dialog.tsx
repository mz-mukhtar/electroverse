import { useContext, useState, type ReactNode } from "react";
import { SignInForm, SignUpForm } from "../account/AccountPages";
import "../account/account.css";
import { SessionContext } from "../session";
import "./projects.css";

/** A box over the page, which stays as it is underneath. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="veil" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

/** Sign in or sign up without leaving the page, so that nothing on it is lost. */
export function SignInHere({ onDone }: { onDone?: () => void }) {
  const [fresh, setFresh] = useState(false);
  const { user } = useContext(SessionContext);
  return (
    <div className="account-form">
      {/* Someone the page still thinks is signed in, whose session has ended. */}
      {user && <p>Your session has ended. Sign in again.</p>}
      {fresh ? <SignUpForm onDone={onDone} /> : <SignInForm onDone={onDone} />}
      <p>
        {fresh ? "Already have an account? " : "No account yet? "}
        <button className="link" onClick={() => setFresh(!fresh)}>{fresh ? "Sign in" : "Sign up"}</button>
      </p>
    </div>
  );
}
