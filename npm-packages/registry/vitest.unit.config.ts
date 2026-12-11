import { defineProject } from "vitest/config";

// The reader, the cache, the resolver and the proxy, against a local registry: a project of this package's
// `vitest.config.ts` and of the repository's, which runs every package's unit tests at once.
export default defineProject({ test: { name: "registry", environment: "node", include: ["src/**/*.test.ts"] } });
