import { useEffect, useState } from "react";
import { About } from "./about/About";
import { LABS } from "./catalogue";
import { ExperimentPage } from "./experiment/ExperimentPage";
import { Home } from "./Home";
import { LabPage } from "./LabPage";
import { LabsPage } from "./LabsPage";
import { Components, TryBench } from "./parts/Components";
import { parseRoute } from "./route";
import { TopBar } from "./TopBar";
import { openTour } from "./tour";

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const changed = () => {
      const withoutTab = (h: string) => h.replace(/\/(manual|experiment|solution)$/, "");
      setHash((old) => {
        if (withoutTab(old) !== withoutTab(window.location.hash)) window.scrollTo(0, 0);
        return window.location.hash;
      });
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return hash;
}

export function App() {
  const preview = new URLSearchParams(window.location.search).has("preview");
  const route = parseRoute(useHash(), preview);

  // The guide, on a first visit to any page, once that page is drawn.
  useEffect(() => {
    const timer = setTimeout(openTour, 500);
    return () => clearTimeout(timer);
  }, []);

  function content() {
    if (route.page === "about") return <About />;
    if (route.page === "components") {
      return route.bench ? <TryBench item={route.item!} /> : <Components item={route.item} />;
    }
    if (route.page === "labs") return <LabsPage preview={preview} />;
    if (route.page === "lab") return <LabPage lab={route.lab} preview={preview} />;
    if (route.page === "experiment") {
      const lab = LABS.find((l) => l.id === route.lab)!;
      return (
        <ExperimentPage key={`${lab.id}/${route.experiment}`} lab={lab} experiment={route.experiment}
                        tab={route.tab} preview={preview} />
      );
    }
    return <Home />;
  }

  // A bench has its own slim header and its own main.
  if (route.page === "experiment" || (route.page === "components" && route.bench)) return content();

  return (
    <>
      <TopBar page={route.page} />
      <main className={route.page}>
        {content()}
        <footer>Device models are generic and nothing was measured on hardware.</footer>
      </main>
    </>
  );
}
