import { defineProject } from "vitest/config";

// The command's parts, in Node, on packs written into temporary folders: a project of this package's
// `vitest.config.ts` and of the repository's, which runs every package's unit tests at once.
export default defineProject({
  test: { name: "pack", environment: "node", include: ["src/**/*.test.ts"], exclude: ["**/*.integration.test.ts", "src/component.test.ts", "src/markup.test.ts", "src/testing.test.ts"] },
});
