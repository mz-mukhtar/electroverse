import { hrefOf } from "./links";
import { Mark } from "./Logo";
import { requestTour } from "./tour";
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
        {link("#/components", "Components", page === "components")}
        {link("#/labs", "Labs", page === "labs" || page === "lab" || page === "experiment")}
        {link("#/about", "About", page === "about")}
      </nav>
      {page === "home" && (
        <a className="outline end" href={hrefOf("divider", "voltage-divider", "experiment")} onClick={requestTour}>
          Show me around
        </a>
      )}
    </header>
  );
}
