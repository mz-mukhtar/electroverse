import { execFileSync } from "node:child_process";
import { createConnection } from "node:net";
import { webkitInDocker } from "../playwright.config";
import { compose, healthy, ROOT } from "./stack";

const listening = (port: number) => new Promise<boolean>((done) => {
  const socket = createConnection({ port, host: "127.0.0.1" }, () => { socket.end(); done(true); });
  socket.on("error", () => done(false));
});

export default async function setup() {
  compose(["up", "-d", "--build", "app"]);
  await healthy();
  // Started only when the WebKit project is among those chosen.
  const chosen = [...process.argv.join(" ").matchAll(/--project[= ](\S+)/g)].map((m) => m[1]);
  if (!webkitInDocker || (chosen.length && !chosen.includes("webkit"))) return;
  const { version } = (await import(`${ROOT}/node_modules/playwright-core/package.json`, { with: { type: "json" } })).default;
  try {
    execFileSync("docker", ["rm", "-f", "ev-e2e-webkit"], { stdio: "ignore" });
  } catch {
    // There was none.
  }
  // Only the browser runs in the image. It listens on this machine alone.
  execFileSync("docker", ["run", "-d", "--rm", "--init", "--name", "ev-e2e-webkit", "--network", "host",
    "-v", `${ROOT}/node_modules/playwright-core:/pw/playwright-core:ro`, `mcr.microsoft.com/playwright:v${version}-noble`,
    "node", "/pw/playwright-core/cli.js", "run-server", "--port", "8198", "--host", "127.0.0.1"], { stdio: "ignore" });
  for (let i = 0; i < 120 && !(await listening(8198)); i++) await new Promise((done) => setTimeout(done, 500));
}
