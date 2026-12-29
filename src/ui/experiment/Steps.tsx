/** An experiment's steps, each with a box to tick off. Ticks are not stored. */
export const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="checklist">
    {steps.map((step) => (
      <li key={step}>
        <label><input type="checkbox" />{step}</label>
      </li>
    ))}
  </ol>
);
