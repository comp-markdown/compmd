import { defineConfig } from "vitest/config";

// Every package's unit tests in one run, so Vitest starts once: `pnpm test:unit` here. A package's own
// `vitest.config.ts` has the same unit project beside its browser tests, which run only there.
export default defineConfig({
  test: {
    projects: [
      "npm-packages/render/vitest.unit.config.ts",
      "npm-packages/sandbox/vitest.unit.config.ts",
      "npm-packages/registry/vitest.unit.config.ts",
      "npm-packages/vite/vitest.unit.config.ts",
      "npm-packages/blog/vitest.unit.config.ts",
      "npm-packages/create-pack/vitest.unit.config.ts",
      "npm-packages/create-pack/vitest.template.config.ts",
      "npm-packages/pack/vitest.unit.config.ts",
      "npm-packages/pack/vitest.dom.config.ts",
      "npm-packages/create-blog/vitest.config.ts",
      "npm-packages/devtools/vitest.config.ts",
      "npm-packages/host-js/vitest.config.ts",
      "npm-packages/lsp/vitest.config.ts",
      "npm-packages/wasm/vitest.config.ts",
      "website/vitest.site.config.ts",
      "website/vitest.playground.config.ts",
      // The packs' own tests, as `compmd-pack test` runs each pack's: in happy-dom, a SoundFont an asset.
      { assetsInclude: ["**/*.sf2", "**/*.sf3"], test: { name: "packs", root: "compmd-packs", environment: "happy-dom", include: ["*/src/**/*.test.{ts,tsx,js,jsx}"] } },
      { test: { name: "vscode", root: "editors/vscode", environment: "node", include: ["src/**/*.test.ts"] } },
    ],
  },
});
