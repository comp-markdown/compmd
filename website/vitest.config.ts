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
      "./vitest.site.config.ts",
      // The dev server's pages, in Chrome and WebKit, and its PDFs: the server started once beforehand, and the PDFs
      // printed by it then.
      { extends: true, test: { name: "dev-server", environment: "node", include: ["build/dev.test.ts"], globalSetup: ["build/dev-server.setup.ts"] } },
      "./vitest.playground.config.ts",
      // What builds for real: the blog from its posts, and every document of the playground's menu processed.
      { extends: true, test: { name: "site-integration", environment: "node", include: ["build/**/*.integration.test.ts"] } },
      { extends: true, plugins: [compmd()], test: { name: "playground-integration", environment: "happy-dom", include: ["playground/src/**/*.integration.test.ts"] } },
      // The playground, built once beforehand, opened in the installed Chrome, with packs from a local registry.
      { test: { name: "playground-page", environment: "node", include: ["playground/test/**/*.test.ts"], globalSetup: ["playground/test/playground.setup.ts"] } },
      // The Components page, built once beforehand, opened in the installed Chrome, with the pack index and npm the test's.
      { test: { name: "components-page", environment: "node", include: ["components/test/**/*.test.ts"], globalSetup: ["components/test/components.setup.ts"] } },
      // The conformance page, built once beforehand, opened in the installed Chrome and in WebKit. A test waits up to
      // 8 s for each step, several in a row, so a slow step fails at its own wait, naming it, before the test's time
      // is up (CMD-717).
      {
        test: {
          name: "conformance-page",
          environment: "node",
          include: ["conformance/test/**/*.test.ts"],
          globalSetup: ["conformance/test/conformance.setup.ts"],
          testTimeout: 30_000,
        },
      },
    ],
  },
});
