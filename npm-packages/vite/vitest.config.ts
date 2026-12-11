import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One test file at a time: files side by side share the cores, and their browsers slow each other past their timeouts.
    maxWorkers: 1,
    projects: [
      "./vitest.unit.config.ts",
      // The example app, built with the plugin once beforehand and served, in Chrome and WebKit through Playwright.
      { test: { name: "example", environment: "node", include: ["test/**/*.test.ts"], globalSetup: ["test/example.setup.ts"] } },
    ],
  },
});
