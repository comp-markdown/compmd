import { defineProject } from "vitest/config";

// The component helpers and the testing kit, in happy-dom, as a pack's own tests run them: a project of this
// package's `vitest.config.ts` and of the repository's, which runs every package's unit tests at once.
export default defineProject({ test: { name: "pack-dom", environment: "happy-dom", include: ["src/component.test.ts", "src/markup.test.ts", "src/testing.test.ts"] } });
