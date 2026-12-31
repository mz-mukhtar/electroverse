import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { creditsFor } from "./src/ui/parts/credits.ts";

/** Tells the app which photos in public/photos/ are credited ones, by what is in each file. */
function photoCredits() {
  const id = "virtual:photo-credits";
  const folder = "public/photos/";
  return {
    name: "photo-credits",
    resolveId: (source: string) => (source === id ? `\0${id}` : undefined),
    load(source: string) {
      if (source !== `\0${id}`) return undefined;
      const list = `${folder}CREDITS.md`;
      if (!existsSync(list)) return "export default {}";
      const fingerprints = Object.fromEntries(readdirSync(folder).map((file) =>
        [file, createHash("sha256").update(readFileSync(folder + file)).digest("hex")]));
      return `export default ${JSON.stringify(creditsFor(readFileSync(list, "utf8"), fingerprints))}`;
    },
  };
}

export default defineConfig({
  plugins: [react(), photoCredits()],
  resolve: {
    // DigitalJS imports one jQuery UI file, which expects its helper files to be
    // loaded already. The complete build has them all.
    alias: { "jquery-ui/ui/widgets/dialog.js": "jquery-ui/dist/jquery-ui.js" },
  },
  // An object keeps the Host header, which the account requests and the live board compare with Origin.
  server: { proxy: { "/api": { target: "http://localhost:8000", ws: true } } },
  // DigitalJS imports names from a CommonJS package, which Node alone cannot do.
  // css: the theme test reads the style sheets.
  test: { css: true, server: { deps: { inline: ["digitaljs", "@joint/core"] } } },
});
