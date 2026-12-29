import { useState, type ReactNode } from "react";
import "./layout.css";

export interface Tab {
  id: string;
  label: string;
  content: ReactNode;
}

/** The right-hand panel: settings on top, then tabs. Hidden tabs stay mounted. */
export function SidePanel({ settings, tabs }: { settings?: ReactNode; tabs: Tab[] }) {
  const [chosen, setChosen] = useState(tabs[0].id);
  return (
    <aside className="side">
      {settings}
      <div className="tablist" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={t.id === chosen} aria-controls={`panel-${t.id}`}
                  onClick={() => setChosen(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} className="tabpanel" role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`}
             hidden={t.id !== chosen}>
          {t.content}
        </div>
      ))}
    </aside>
  );
}

/**
 * Wide screens: palette, circuit and panel in a row, with plots underneath.
 * Below 1100px the panel goes under the circuit. Nothing in the panel can move
 * the circuit.
 */
export function Layout({ palette, toolbar, circuit, panel, below }: {
  palette?: ReactNode; toolbar?: ReactNode; circuit: ReactNode; panel: ReactNode; below?: ReactNode;
}) {
  return (
    <div className={palette ? "workbench" : "workbench no-palette"}>
      {palette && <div className="palette">{palette}</div>}
      <div className="centre">
        {toolbar && <div className="toolbar">{toolbar}</div>}
        {circuit}
      </div>
      {panel}
      {below && <div className="below">{below}</div>}
    </div>
  );
}
