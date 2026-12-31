// The test stack: a Compose project of its own, so that nothing of the normal one is touched.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
export const PROJECT = "ev-e2e";
export const BASE = "http://127.0.0.1:8199";

/** Set here so that a .env file in the project does not decide them. */
export const ENV: NodeJS.ProcessEnv = {
  ...process.env,
  HOST_PORT: "8199", ENABLE_ATTEMPT_LOG: "1", COOKIE_SECURE: "", TRUST_PROXY: "", ENABLE_EXPLAIN: "", GEMINI_API_KEY: "",
};

export const compose = (args: string[], env: NodeJS.ProcessEnv = {}, cwd = ROOT) =>
  execFileSync("docker", ["compose", "-p", PROJECT, ...args], {
    cwd, env: { ...ENV, ...env }, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 600_000,
  });

export async function healthy() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("The app did not become healthy");
}

/** A fresh process, which forgets the rate limits. The database stays. */
export async function restart(env: NodeJS.ProcessEnv = {}) {
  compose(["up", "-d", "--force-recreate", "app"], env);
  await healthy();
  // A new container brings a new network interface, and Chromium drops the
  // requests in flight when it notices (ERR_NETWORK_CHANGED). Let that pass first.
  await new Promise((done) => setTimeout(done, 3000));
}

/** Runs Python in the app's container, to look at the database. */
export const python = (code: string) => compose(["exec", "-T", "app", "python", "-c", code]);
