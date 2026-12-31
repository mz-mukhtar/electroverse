import { execFileSync } from "node:child_process";
import { webkitInDocker } from "../playwright.config";

export default function teardown() {
  if (!webkitInDocker) return;
  try {
    execFileSync("docker", ["stop", "ev-e2e-webkit"], { stdio: "ignore" });
  } catch {
    // Already gone.
  }
}
