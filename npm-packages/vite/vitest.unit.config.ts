import { defineProject } from "vitest/config";

// The configuration, finding packs and the plugin's own parts, in Node: a project of this package's
// `vitest.config.ts` and of the repository's, which runs every package's unit tests at once.
export default defineProject({ test: { name: "vite", environment: "node", include: ["src/**/*.test.ts"] } });
