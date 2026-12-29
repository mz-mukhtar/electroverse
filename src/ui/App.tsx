import { useEffect, useState } from "react";
import { About } from "./about/About";
import { CATALOGUE, LABS } from "./catalogue";
import { Home } from "./Home";
import { LabPage } from "./LabPage";
import { LabsPage } from "./LabsPage";
import { parseRoute } from "./route";
import { TopBar } from "./TopBar";

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const changed = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return hash;
}

export function App() {
  const preview = new URLSearchParams(window.location.search).has("preview");
  const route = parseRoute(useHash(), preview);

  function content() {
    if (route.page === "about") return <About />;
    if (route.page === "labs") return <LabsPage preview={preview} />;
    if (route.page === "lab") return <LabPage lab={route.lab} preview={preview} />;
    if (route.page === "experiment") {
      const lab = LABS.find((l) => l.id === route.lab)!;
      return (
        <>
          <p><a href={`#/labs/${lab.id}`}>← {CATALOGUE.find((g) => g.id === lab.id)!.title}</a></p>
          <lab.View key={`${lab.id}/${route.experiment}`} selected={route.experiment} />
        </>
      );
    }
    return <Home />;
  }

  return (
    <>
      <TopBar page={route.page} />
      <main>
        {content()}
        <footer>Device models are generic and nothing was measured on hardware.</footer>
      </main>
    </>
  );
}
