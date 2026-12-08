// The packs `createPack` and `createWrappedPack` write for the pack tests: written, built and served once beforehand
// (`packs.setup.ts`), and checked by `pack.test.ts`. They sit in this package's folder, so they find the repository's
// packages.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

export const OUT = join(import.meta.dirname, ".out");

/**
 * `compmd-pack`, as a pack's scripts run it. Found with `require`'s resolution: the setup runs in Vite's module runner,
 * which lacks `import.meta.resolve`.
 */
const CLI = join(dirname(createRequire(import.meta.filename).resolve("@compmd/pack")), "cli.js");

/** Runs `compmd-pack` with `args` in `folder`, as a pack's scripts do. */
export function compmdPack(folder: string, ...args: string[]): string {
  return execFileSync("node", [CLI, ...args], { cwd: folder, encoding: "utf8", stdio: "pipe" });
}

/**
 * The packs of a component of their own, a leaf and a code renderer: what `createPack` is given (`created`), the port
 * each is served at, and what its demo's first use shows.
 */
export const PACKS = [
  { variant: "a leaf", created: { folder: join(OUT, "badge"), name: "@kit/badge", component: "badge" }, port: 4198, shows: { label: "Hello, from badge", text: "Hello" } },
  { variant: "a code renderer", created: { folder: join(OUT, "diagram"), name: "@kit/diagram", component: "diagram", renders: "dot" }, port: 4199, shows: { label: "Two lines of dot", text: "first line" } },
];

/** The pack of an npm package's component: what `createWrappedPack` is given, and the port it is served at. */
export const WRAPPED = { created: { folder: join(OUT, "qr-code"), name: "@kit/qr-code", component: "qr-code", from: "react-qr-code" }, port: 4197 };

/** The library pack, built from a library as `npm install` would put it. */
export const LIBRARY = { folder: join(OUT, "tiny"), name: "@kit/tiny", component: "tiny", library: "tiny-lib" };

/** The pack that shares the library pack, naming it in its peerDependencies. */
export const SHARING = { folder: join(OUT, "gauge"), name: "@kit/gauge", component: "gauge" };
