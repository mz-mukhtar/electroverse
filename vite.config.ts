import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // DigitalJS imports one jQuery UI file, which expects its helper files to be
    // loaded already. The complete build has them all.
    alias: { "jquery-ui/ui/widgets/dialog.js": "jquery-ui/dist/jquery-ui.js" },
  },
  server: { proxy: { "/api": "http://localhost:8000" } },
  // DigitalJS imports names from a CommonJS package, which Node alone cannot do.
  // css: the theme test reads the style sheets.
  test: { css: true, server: { deps: { inline: ["digitaljs", "@joint/core"] } } },
});
