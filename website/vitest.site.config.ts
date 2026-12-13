import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineProject } from "vitest/config";

// The site's modules, in happy-dom: a project of the website's `vitest.config.ts` and of the repository's, which runs
// every package's unit tests at once.
export default defineProject({
  plugins: [svelte()],
  // Svelte's browser build, which `mount` needs.
  resolve: { conditions: ["browser"] },
  server: { fs: { allow: [".."] } },
  test: {
    name: "site",
    environment: "happy-dom",
    include: ["src/**/*.test.ts", "build/**/*.test.ts", "snippets/**/*.test.ts", "conformance/src/**/*.test.ts"],
    exclude: ["**/*.integration.test.ts", "build/dev.test.ts"],
    // Vite reads the sandbox's import of CompMD's grammar, a JSON module, which Node's loader would refuse here.
    server: { deps: { inline: ["@compmd/sandbox", "@compmd/textmate"] } },
  },
});
