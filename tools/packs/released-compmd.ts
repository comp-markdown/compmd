// `release-packs`' gate (RELEASING.md, *The packs*): a pack goes to npm only once the latest CompMD there can process
// it. Each pack to release is checked twice, by the pack tool on npm and by this repository's, `checkPack` processing
// its document and its demo; a problem only the released tool finds is what the pack waits for, a CompMD release.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as current from "@compmd/pack";
import { PACKS } from "./versions.ts";

/** Each pack's problems, by its folder's name in `compmd-packs/`; a pack without any has an empty list. */
export type ProblemsByPack = ReadonlyMap<string, readonly string[]>;

/**
 * The packs checked by the pack tool on npm and by this repository's: `version` is the released tool's, and `spec` the
 * spec version its processor implements, its `SPEC_VERSION`.
 */
export interface CompatibilityReport {
  version: string;
  spec: string;
  released: ProblemsByPack;
  current: ProblemsByPack;
}

/**
 * The problems the released tool finds in each pack that this repository's doesn't: what the pack needs of CompMD
 * that no release has. Packs with none are left out.
 *
 * @example
 * onlyReleasedProblems(new Map([["guitar-tab", ["index.comp.md:9:5: F005 …"]]]), new Map([["guitar-tab", []]]));
 * // Map { "guitar-tab" => ["index.comp.md:9:5: F005 …"] }
 */
export function onlyReleasedProblems(released: ProblemsByPack, currentProblems: ProblemsByPack): ProblemsByPack {
  const waiting = new Map<string, readonly string[]>();
  for (const [pack, problems] of released) {
    const known = new Set(currentProblems.get(pack) ?? []);
    const only = problems.filter((problem) => !known.has(problem));
    if (only.length > 0) waiting.set(pack, only);
  }
  return waiting;
}

/** What a pack tool exports that the gate uses: the released one's and this repository's are the same shape. */
interface PackTool {
  readPack(dir: string): Promise<current.Pack>;
  checkPack(pack: current.Pack): Promise<string[]>;
}

/** `tool`'s problems with each of `packs`, a pack it can't read being that one problem. */
async function problemsOf(tool: PackTool, root: string, packs: readonly string[]): Promise<ProblemsByPack> {
  const found = new Map<string, readonly string[]>();
  for (const pack of packs) {
    const problems = await tool
      .readPack(join(root, PACKS, pack))
      .then((read) => tool.checkPack(read))
      .catch((error: unknown) => [`can't read it: ${error instanceof Error ? error.message : String(error)}`]);
    found.set(pack, problems);
  }
  return found;
}

/**
 * Builds each of `packs` and checks it with the latest `@compmd/pack` on npm, installed in a folder of its own, and
 * with this repository's, and reads the spec version the processor installed with it implements. The build comes
 * first, since a pack not built is checked no further than its modules.
 */
export async function checkWithReleased(root: string, packs: readonly string[]): Promise<CompatibilityReport> {
  for (const pack of packs) execFileSync("pnpm", ["--dir", join(root, PACKS, pack), "build"], { stdio: ["ignore", "ignore", "inherit"] });
  const folder = mkdtempSync(join(tmpdir(), "compmd-released-"));
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--prefix", folder, "@compmd/pack@latest"], { cwd: folder, stdio: ["ignore", "ignore", "inherit"] });
  const installed = join(folder, "node_modules", "@compmd", "pack");
  const { version } = JSON.parse(readFileSync(join(installed, "package.json"), "utf8")) as { version: string };
  const released = (await import(pathToFileURL(join(installed, "dist", "index.js")).href)) as PackTool;
  const processor = join(folder, "node_modules", "@compmd", "processor", "dist", "index.js");
  const { SPEC_VERSION: spec } = (await import(pathToFileURL(processor).href)) as { SPEC_VERSION: string };
  return { version, spec, released: await problemsOf(released, root, packs), current: await problemsOf(current, root, packs) };
}
