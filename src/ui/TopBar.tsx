import { Mark } from "./Logo";
import type { Route } from "./route";

export function TopBar({ page }: { page: Route["page"] }) {
  const link = (href: string, text: string, current: boolean) => (
    <a href={href} aria-current={current ? "page" : undefined}>{text}</a>
  );
  return (
    <header className="topbar">
      <a className="brand" href="#/"><Mark />ElectroVerse</a>
      <nav aria-label="Main">
        {link("#/", "Home", page === "home")}
        {link("#/labs", "Labs", page === "labs" || page === "lab" || page === "experiment")}
        {link("#/about", "About", page === "about")}
      </nav>
    </header>
  );
}
