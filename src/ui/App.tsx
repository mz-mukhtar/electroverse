import { useState } from "react";
import divider from "../labs/divider";
import lab1 from "../labs/lab1";
import lab2 from "../labs/lab2";

const LABS = [lab1, lab2, divider];

export function App() {
  const [lab, setLab] = useState(LABS[0]);
  return (
    <main>
      <h1>ElectroVerse</h1>
      <nav>
        {LABS.map((l) => (
          <button key={l.id} aria-pressed={l === lab} onClick={() => setLab(l)}>{l.title}</button>
        ))}
      </nav>
      <lab.View key={lab.id} />
    </main>
  );
}
