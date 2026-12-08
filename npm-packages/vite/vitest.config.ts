import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One test file at a time: files side by side share the cores, and their browsers slow each other past their timeouts.
    maxWorkers: 1,
    projects: [
      // The configuration, finding packs and the plugin's own parts, in Node.
      { test: { name: "unit", environment: "node", include: ["src/**/*.test.ts"] } },
      // The example app, built with the plugin once beforehand and served, in Chrome and WebKit through Playwright.
      { test: { name: "example", environment: "node", include: ["test/**/*.test.ts"], globalSetup: ["test/example.setup.ts"] } },
    ],
  },
});
