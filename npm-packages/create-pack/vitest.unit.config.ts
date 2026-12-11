import { defineProject } from "vitest/config";

// Writing a pack, in Node: a project of this package's `vitest.config.ts` and of the repository's, which runs every
// package's unit tests at once.
export default defineProject({ test: { name: "create-pack", environment: "node", include: ["src/**/*.test.ts"], exclude: ["**/*.integration.test.ts"] } });
