import { defineProject } from "vitest/config";

// The template's components, in happy-dom, as `compmd-pack test` runs a written pack's tests: a project of this
// package's `vitest.config.ts` and of the repository's, which runs every package's unit tests at once.
export default defineProject({ test: { name: "create-pack-template", environment: "happy-dom", include: ["template/*/src/*.test.ts"] } });
