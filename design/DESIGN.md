# ElectroVerse look and first-visit guide

The *.mockup.html files are the visual reference. Read their inline styles for
exact sizes and colours. Do not copy their template syntax, sample data or
formulas: they are pictures of the target, not app code.

## Rules that do not change
- AGENTS.md still applies. Simulated numbers come only from the server, so the
  home page voltage divider calls POST /api/simulate (debounced). If it fails,
  show the circuit and say the simulator is not reachable.
- Keep every feature: circuit and analysis selectors, every part, plots,
  Steps / Readings / Explain, previous and next, old #/ links, keyboard access.
- Keep manual text and the "Draft, not yet checked" label.
- Counts and lab names come from the catalogue, never typed in.
- Light theme only.

## Tokens
ink #14213d, muted #52607a, action blue #1747b8, lead red #c7361b,
line #cdd8c7, pad #eef4e8, grid #d6e4cd (20px squares), page #fbfcfa,
surface #ffffff, focus ring #e0a100 (3px), warning text #7a4d00.
Corners: 4px controls, 6px panels. No drop shadows except the guide card.

## Type
Barlow for interface and headings, Source Serif 4 for manual reading text.
Self-host with @fontsource/barlow and @fontsource/source-serif-4 (no CDN).

## Screens
- Home: live divider beside the headline, the four-step wire, the lab list with
  a schematic symbol per lab.
- Lab: numbered experiment rows, the whole row is the link.
- Experiment: slim header with a Manual / Experiment switch; parts as a symbol
  grid; circuit on the grid pad; one large blue Run button; panel on the right.
  Positive leads red, others ink, only where the app knows the polarity.
  Everything must fit 1366x700 without page scrolling.
- Manual: section links on the left, 700px reading column, formulas on the pad
  colour, "Go to the experiment" at the end.
- Logic, lamp wiring and BPSK screens use the same header, panel and controls.

## First-visit guide
Use driver.js (MIT). Five steps, as in experiment.mockup.html: parts, change a
value, run, predict and compare, manual. Start it once, on the first visit to
an experiment; "Show me around" in the header replays it. Skip and Esc close it.
Remember "seen" in localStorage inside try/catch. Skip a step whose target is
not on that screen, and adapt the wording for logic, wiring and BPSK.

List driver.js and both fonts, with their licences, on the About page.
