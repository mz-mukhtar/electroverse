// A table of the last run, by section and browser: node e2e/summary.mjs
import { readFileSync } from "node:fs";

const report = JSON.parse(readFileSync(new URL("report/results.json", import.meta.url)));
const tally = {};
const browsers = [];
const walk = (suite) => {
  for (const child of suite.suites ?? []) walk(child);
  for (const spec of suite.specs ?? [])
    for (const test of spec.tests) {
      const section = spec.title.split(":")[0];
      if (!browsers.includes(test.projectName)) browsers.push(test.projectName);
      const cell = ((tally[section] ??= {})[test.projectName] ??= { expected: 0, unexpected: 0, flaky: 0, skipped: 0 });
      cell[test.status]++;
    }
};
report.suites.forEach(walk);

const say = (c) => {
  if (!c) return "NOT RUN";
  const notes = [c.unexpected && `${c.unexpected} failed`, c.flaky && `${c.flaky} flaky`, c.skipped && `${c.skipped} not run`].filter(Boolean);
  const verdict = c.unexpected ? "FAIL" : c.expected || c.flaky ? "PASS" : "NOT RUN";
  return `${verdict} ${c.expected + c.flaky}${notes.length ? ` (${notes.join(", ")})` : ""}`;
};
console.log(`| | ${browsers.join(" | ")} |\n|---|${browsers.map(() => "---|").join("")}`);
for (const section of Object.keys(tally).sort()) console.log(`| ${section} | ${browsers.map((b) => say(tally[section][b])).join(" | ")} |`);
