import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One test file at a time: files side by side share the cores, and their browsers slow each other past their timeouts.
    maxWorkers: 1,
    projects: [
      // Reading, rendering and writing a blog, in Node.
      { test: { name: "unit", environment: "node", include: ["src/**/*.test.ts"] } },
      // A blog served and opened in Chrome and WebKit through Playwright.
      { test: { name: "browser", environment: "node", include: ["test/**/*.test.ts"] } },
    ],
  },
});
