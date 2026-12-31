import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Playwright's WebKit is built for Ubuntu and Debian. Elsewhere on Linux it runs
// in Playwright's own image, which global-setup.ts starts.
export const webkitInDocker = process.platform === "linux"
  && !/^ID(_LIKE)?=.*(ubuntu|debian)/m.test(readFileSync("/etc/os-release", "utf8"));

const wide = { viewport: { width: 1366, height: 700 } };

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.ts",
  // One at a time: the tests share one server, restart it and reset its database.
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  outputDir: "results",
  reporter: [["list"], ["json", { outputFile: "report/results.json" }]],
  globalSetup: "./support/global-setup.ts",
  globalTeardown: "./support/global-teardown.ts",
  use: {
    baseURL: "http://127.0.0.1:8199",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...wide } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...wide } },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"], ...wide, ...(webkitInDocker && { connectOptions: { wsEndpoint: "ws://127.0.0.1:8198/" } }) },
    },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
