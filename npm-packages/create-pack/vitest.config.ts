import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One test file at a time: files side by side share the cores, and their browsers slow each other past their timeouts.
    maxWorkers: 1,
    projects: [
      // Writing a pack, in Node.
      { test: { name: "unit", environment: "node", include: ["src/**/*.test.ts"] } },
      // The template's components, in happy-dom, as `compmd-pack test` runs a written pack's tests.
      { test: { name: "template", environment: "happy-dom", include: ["template/*/src/*.test.ts"] } },
      // Packs written, checked and built once beforehand, then opened in their test pages, in Chrome and WebKit through
      // Playwright. The packs written run their own tests, in their folders.
      { test: { name: "pack", environment: "node", include: ["test/**/*.test.ts"], exclude: ["test/.out/**"], globalSetup: ["test/packs.setup.ts"] } },
    ],
  },
});
