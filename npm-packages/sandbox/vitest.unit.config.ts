import { defineProject } from "vitest/config";

// The protocol and what needs no DOM: a project of this package's `vitest.config.ts` and of the repository's, which
// runs every package's unit tests at once.
export default defineProject({ test: { name: "sandbox", environment: "node", include: ["src/**/*.test.ts"], exclude: ["**/*.integration.test.ts"] } });
