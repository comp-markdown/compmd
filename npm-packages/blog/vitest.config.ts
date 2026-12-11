import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One test file at a time: files side by side share the cores, and their browsers slow each other past their timeouts.
    maxWorkers: 1,
    projects: [
      "./vitest.unit.config.ts",
      // What watches real files, with real waits.
      { test: { name: "integration", environment: "node", include: ["src/**/*.integration.test.ts"] } },
      // A blog served and opened in Chrome and WebKit through Playwright.
      { test: { name: "browser", environment: "node", include: ["test/**/*.test.ts"] } },
    ],
  },
});
