import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineProject } from "vitest/config";

// The renderer's unit tests, in happy-dom: a project of this package's `vitest.config.ts` and of the repository's,
// which runs every package's unit tests at once.
export default defineProject({
  // Compiles the Svelte binding's runes and the test components.
  plugins: [svelte()],
  // Svelte's browser build, which `mount` needs.
  resolve: { conditions: ["browser"] },
  test: { name: "render", environment: "happy-dom", include: ["src/**/*.test.ts", "test/**/*.test.ts"], exclude: ["test/browser/**"] },
});
