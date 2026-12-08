import { defineConfig } from "vitest/config";

export default defineConfig({
  // The page built once beforehand, then opened in two browsers.
  test: { environment: "node", include: ["test/**/*.test.ts"], globalSetup: ["test/preview.setup.ts"] },
});
