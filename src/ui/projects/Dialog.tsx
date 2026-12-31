import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { SignInForm, SignUpForm } from "../account/AccountPages";
import "../account/account.css";
import { SessionContext } from "../session";
import "./projects.css";

/** A box over the page, which stays as it is underneath. */
export function Dialog({ title, onClose, close = "Cancel", children }: { title: string; onClose: () => void; close?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement);
  // The box takes the keyboard when it opens, and hands it back when it closes.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("input, button")?.focus();
    // Tab goes round what is in the box, and never to the page behind it. Every
    // press is handled here, so that Safari, which skips buttons, cannot slip out.
    const keep = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !box.current) return;
      const inside = [...box.current.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea")]
        .filter((el) => !el.matches(":disabled") && !el.hidden);
      if (!inside.length) return;
      e.preventDefault();
      const at = inside.indexOf(document.activeElement as HTMLElement);
      const next = at < 0 ? (e.shiftKey ? inside.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + inside.length) % inside.length;
      inside[next].focus();
    };
    window.addEventListener("keydown", keep);
    return () => {
      window.removeEventListener("keydown", keep);
      (opener as HTMLElement | null)?.focus?.();
    };
  }, []);
  return (
    <div className="veil" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>{close}</button>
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
