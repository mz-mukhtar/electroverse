import { useState, type ReactNode } from "react";
import "./layout.css";

export interface Tab {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * The right-hand panel: tabs on top, and underneath them whatever settings do
 * not belong on the pad. Hidden tabs stay mounted. Give `chosen` and
 * `onChoose` to switch tabs from outside.
 */
export function SidePanel({ tabs, chosen, onChoose, settings }: {
  tabs: Tab[]; chosen?: string; onChoose?: (id: string) => void; settings?: ReactNode;
}) {
  const [own, setOwn] = useState(tabs[0].id);
  const shown = chosen ?? own;
  return (
    <aside className="side" aria-label="Guidance and results" data-tour="predict">
      <div className="tablist" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={t.id === shown} aria-controls={`panel-${t.id}`}
                  onClick={() => (onChoose ?? setOwn)(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="panels">
        {tabs.map((t) => (
          <div key={t.id} className="tabpanel" role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`}
               hidden={t.id !== shown}>
            {t.content}
          </div>
        ))}
      </div>
      {settings}
    </aside>
  );
}

/** Something else to look at where the circuit is, such as plots. */
export interface View {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * The experiment screen: palette, then a toolbar over the pad, then the panel.
 * On a wide screen it fills the window and nothing scrolls the page; below
 * 1100px the panel goes under the pad. With `views`, a switch in the toolbar
 * shows one of them over the circuit, which stays as it was underneath.
 */
export function Layout({ palette, toolbar, actions, circuit, panel, views = [], view, onView, main = "Circuit" }: {
  palette?: ReactNode; toolbar?: ReactNode; actions?: ReactNode; circuit: ReactNode; panel: ReactNode;
  views?: View[]; view?: string; onView?: (id: string) => void;
  /** What the switch calls the pad itself. */
  main?: string;
}) {
  const [own, setOwn] = useState("circuit");
  const shown = view ?? own;
  const active = views.some((v) => v.id === shown) ? shown : "circuit";
  const choose = onView ?? setOwn;
  return (
    <div className={palette ? "workbench" : "workbench no-palette"}>
      {palette && <aside className="palette" aria-label="Parts" data-tour="parts">{palette}</aside>}
      <div className="centre">
        <div className="toolbar">
          {toolbar}
          {views.length > 0 && (
            <div className="switch small" role="group" aria-label="Show">
              {[{ id: "circuit", label: main }, ...views].map((v) => (
                <button key={v.id} aria-pressed={v.id === active} onClick={() => choose(v.id)}>{v.label}</button>
              ))}
            </div>
          )}
          <span className="spacer" />
          {actions}
        </div>
        <div className="stage" data-tour="value">
          <div className="pad" inert={active !== "circuit"}>{circuit}</div>
          {views.map((v) => (
            <div key={v.id} className={v.id === active ? "view" : "view away"} inert={v.id !== active}>{v.content}</div>
          ))}
        </div>
      </div>
      {panel}
    </div>
  );
}
