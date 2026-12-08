import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [svelte()],
  // Svelte's browser build, which `mount` needs.
  resolve: { conditions: ["browser"] },
  server: { fs: { allow: [".."] } },
  test: {
    // One test file at a time: files side by side share the cores, and the builds and browsers some run slow the
    // others past their timeouts.
    maxWorkers: 1,
    // Vite reads the sandbox's import of CompMD's grammar, a JSON module, which Node's loader would refuse here.
    server: { deps: { inline: ["@compmd/sandbox", "@compmd/textmate"] } },
    projects: [
      { extends: true, test: { name: "site", environment: "happy-dom", include: ["src/**/*.test.ts", "build/**/*.test.ts", "snippets/**/*.test.ts"], exclude: ["build/dev.test.ts"] } },
      // The dev server's pages, in Chrome and WebKit, and its PDFs: the server started once beforehand, and the PDFs
      // printed by it then.
      { extends: true, test: { name: "dev-server", environment: "node", include: ["build/dev.test.ts"], globalSetup: ["build/dev-server.setup.ts"] } },
      // The playground's modules, with `virtual:compmd` of its own configuration (`playground/compmd.config.json`).
      { extends: true, plugins: [compmd()], test: { name: "playground", environment: "happy-dom", include: ["playground/src/**/*.test.ts"] } },
      // The playground, built once beforehand, opened in the installed Chrome, with packs from a local registry.
      { test: { name: "playground-page", environment: "node", include: ["playground/test/**/*.test.ts"], globalSetup: ["playground/test/playground.setup.ts"] } },
      // The Components page, built once beforehand, opened in the installed Chrome, with the pack index and npm the test's.
      { test: { name: "components-page", environment: "node", include: ["components/test/**/*.test.ts"], globalSetup: ["components/test/components.setup.ts"] } },
    ],
  },
});
