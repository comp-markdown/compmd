import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      "./vitest.unit.config.ts",
      "./vitest.dom.config.ts",
      // What builds a pack's page for real.
      { test: { name: "integration", environment: "node", include: ["src/**/*.integration.test.ts"], testTimeout: 60_000 } },
    ],
  },
});
