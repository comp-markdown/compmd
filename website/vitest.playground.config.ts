import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineProject } from "vitest/config";

// The playground's modules, with `virtual:compmd` of its own configuration (`playground/compmd.config.json`), in
// happy-dom: a project of the website's `vitest.config.ts` and of the repository's, which runs every package's unit
// tests at once.
export default defineProject({
  plugins: [svelte(), compmd()],
  // Svelte's browser build, which `mount` needs.
  resolve: { conditions: ["browser"] },
  server: { fs: { allow: [".."] } },
  test: {
    name: "playground",
    environment: "happy-dom",
    include: ["playground/src/**/*.test.ts"],
    exclude: ["**/*.integration.test.ts"],
    // Vite reads the sandbox's import of CompMD's grammar, a JSON module, which Node's loader would refuse here.
    server: { deps: { inline: ["@compmd/sandbox", "@compmd/textmate"] } },
  },
});
