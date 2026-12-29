import { STEPS } from "./steps";
import "./home.css";

/** The four steps, on one wire. */
export const Wire = () => (
  <ol className="wire">
    {STEPS.map(([name, text], i) => (
      <li key={name}>
        <span aria-hidden="true">{i + 1}</span>
        <h3>{name}</h3>
        <p>{text}</p>
      </li>
    ))}
  </ol>
);
