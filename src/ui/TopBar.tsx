import { useContext } from "react";
import { Mark } from "./Logo";
import { startTour } from "./tour";
import type { Route } from "./route";
import { SessionContext } from "./session";

export function TopBar({ page }: { page: Route["page"] }) {
  const { user } = useContext(SessionContext);
  const link = (href: string, text: string, current: boolean) => (
    <a href={href} aria-current={current ? "page" : undefined}>{text}</a>
  );
  return (
    <header className="topbar">
      <a className="brand" href="#/"><Mark />ElectroVerse</a>
      <nav aria-label="Main">
        {link("#/", "Home", page === "home")}
        {link("#/components", "Components", page === "components")}
        {link("#/labs", "Labs", page === "labs" || page === "lab" || page === "experiment")}
        {link("#/gallery", "Gallery", page === "gallery")}
        {link("#/about", "About", page === "about")}
      </nav>
      <div className="end">
        {/* Nothing until the server has said who it is, so that "Sign in" does not flash by. */}
        {user && (
          <>
            {link("#/projects", "My projects", page === "projects")}
            {link("#/classes", "Classes", page === "classes")}
            <a className="who" href="#/account" title="Your account" aria-current={page === "account" ? "page" : undefined}>
              {user.name}
            </a>
          </>
        )}
        {user === null && link("#/signin", "Sign in", page === "signin" || page === "signup")}
        <button className="outline" onClick={startTour}>Show me around</button>
      </div>
    </header>
  );
}
