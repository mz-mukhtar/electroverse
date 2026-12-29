import { useEffect, useState } from "react";
import { CATALOGUE, LABS } from "./catalogue";
import { Menu } from "./Menu";

/** The open experiment, from an address such as #/lab1/lab1-2. */
function useRoute() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const changed = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const [, lab, experiment] = hash.split("/");
  return { lab: LABS.find((l) => l.id === lab), experiment };
}

export function App() {
  const { lab, experiment } = useRoute();
  const entry = CATALOGUE.flatMap((g) => g.entries).find((e) => e.id === experiment);
  const preview = new URLSearchParams(window.location.search).has("preview");
  const open = lab && (!entry?.coming || preview);
  return (
    <main>
      <h1>ElectroVerse</h1>
      {open ? (
        <>
          <p><a href="#/">← All experiments</a></p>
          <lab.View key={`${lab.id}/${experiment}`} selected={experiment} />
        </>
      ) : (
        <Menu />
      )}
    </main>
  );
}
