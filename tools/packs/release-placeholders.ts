// `cargo make release-placeholders <name>...` (RELEASING.md, *A placeholder first*): creates new packages before the
// first release that publishes them, the implementation's and the grammars' (`release-origin.ts` says where each is
// released from). For an npm package npm doesn't have, it publishes the placeholder (`placeholder.ts`), then sets its
// trusted publisher, its repository's `release.yml`, staging only. For a crate crates.io doesn't have, it publishes the
// placeholder crate (`crate-placeholder.ts`) with the author's `cargo login`, and says how to set its trusted publisher
// on crates.io, which is the author's step on the website. With `--dry-run` it says what it would do, and does nothing.
//
//   node tools/packs/release-placeholders.ts [--dry-run] <name>...

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { crateFiles, hasCrate } from "./crate-placeholder.ts";
import { npmCommand, runNpm, type RunNpm } from "./npm.ts";
import { publishArgs, trustArgs } from "./pack-placeholders.ts";
import { placeholderFiles } from "./placeholder.ts";
import { versionsOf } from "./registry.ts";
import { CRATES_ENVIRONMENT, originsOf, type ReleaseOrigin } from "./release-origin.ts";

/** npm asks for a pause between packages set up one after the other. */
const PAUSE_MS = 2000;

/** Runs cargo with some arguments in a folder; throws when it fails. */
export type RunCargo = (args: readonly string[], folder: string) => void;

/** What `releasePlaceholders` does through: each a stub in its tests. */
export interface Steps {
  /** Whether npm has the package. */
  hasPackage(name: string): Promise<boolean>;
  /** Whether crates.io has the crate. */
  hasCrate(name: string): Promise<boolean>;
  /** The text of a licence file of this checkout. */
  license(path: string): string;
  /** Writes `files` (by path) to a new folder outside the repository, and gives its path. */
  write(files: Record<string, string>): string;
  npm: RunNpm;
  cargo: RunCargo;
  pause(): Promise<void>;
  log(line: string): void;
}

/** cargo's arguments that publish the placeholder crate in the folder it runs in. */
export const cargoPublishArgs: readonly string[] = ["publish", "--allow-dirty"];

/** What the author does on crates.io for a crate's trusted publisher, which no command sets. */
export function crateTrustStep({ name, repository, workflow }: ReleaseOrigin): string {
  const [owner, project] = repository.split("/");
  return `set its trusted publisher on https://crates.io/crates/${name}/settings, Trusted Publishing, GitHub: the owner ${String(owner)}, the repository ${String(project)}, the workflow ${workflow}, the environment ${CRATES_ENVIRONMENT}`;
}

/**
 * Publishes a placeholder of each of `names` on each registry that should have it and doesn't: an npm package, with
 * its trusted publisher set; a crate, its trusted publisher's steps said.
 *
 * @returns The exit code: 0, or 2 for a name that is no package of the implementation's or the grammars' (nothing done then).
 * @throws Error when npm, cargo or a registry fails, after the names before it are done.
 */
export async function releasePlaceholders(names: readonly string[], options: { dryRun: boolean }, steps: Steps): Promise<number> {
  const wrong = names.filter((name) => originsOf(name).length === 0);
  if (names.length === 0 || wrong.length > 0) {
    steps.log(
      names.length === 0
        ? "name the packages and crates: cargo make release-placeholders @compmd/lsp compmd-lsp"
        : `neither an @compmd/ package, a compmd crate nor a grammar's package: ${wrong.join(", ")}`,
    );
    return 2;
  }
  const created: ReleaseOrigin[] = [];
  for (const origin of names.flatMap(originsOf)) {
    const npm = origin.registry === "npm";
    if (npm ? await steps.hasPackage(origin.name) : await steps.hasCrate(origin.name)) {
      steps.log(`${origin.name}: ${origin.registry} has it already, left as it is`);
      continue;
    }
    if (npm) await placePackage(origin, options, steps, created.some((done) => done.registry === "npm"));
    else placeCrate(origin, options, steps);
    created.push(origin);
  }
  if (options.dryRun || created.length === 0) return 0;
  for (const origin of created) if (origin.registry === "crates.io") steps.log(`${origin.name}: ${crateTrustStep(origin)}`);
  // A trusted publisher that hasn't published in 2 days expires (RELEASING.md).
  steps.log(`Release within 2 days, or the trusted publishers expire: the tag v<version> (RELEASING.md). Deprecate the npm placeholders and yank the crates' once the first versions are out.`);
  return 0;
}

/** The placeholder of an npm package, then its trusted publisher; after a pause when one came before it. */
async function placePackage(origin: ReleaseOrigin, options: { dryRun: boolean }, steps: Steps, after: boolean): Promise<void> {
  const files = placeholderFiles(origin, steps.license(origin.license));
  const trust = trustArgs(origin.name, origin.workflow, origin.repository);
  if (options.dryRun) {
    steps.log(`${origin.name}: would publish 0.0.0 on npm (${Object.keys(files).join(", ")}), then set its trusted publisher:`);
    steps.log(`  ${npmCommand(publishArgs("<a new folder>")).join(" ")}`);
    steps.log(`  ${npmCommand(trust).join(" ")}`);
    return;
  }
  if (after) await steps.pause();
  steps.npm(publishArgs(steps.write(files)));
  await steps.pause();
  steps.npm(trust);
  steps.log(`${origin.name}: 0.0.0 published on npm, its trusted publisher set (${origin.repository}, ${origin.workflow}, staging only)`);
}

/** The placeholder of a crate on crates.io. */
function placeCrate(origin: ReleaseOrigin, options: { dryRun: boolean }, steps: Steps): void {
  const files = crateFiles(origin, steps.license(origin.license));
  if (options.dryRun) {
    steps.log(`${origin.name}: would publish 0.0.0 on crates.io (${Object.keys(files).join(", ")}) from a new folder: cargo ${cargoPublishArgs.join(" ")}`);
    steps.log(`  then ${crateTrustStep(origin)}`);
    return;
  }
  steps.cargo(cargoPublishArgs, steps.write(files));
  steps.log(`${origin.name}: 0.0.0 published on crates.io`);
}

/** The steps as they run: the registries over HTTP, npm and cargo in the terminal, folders in the system's temporary one. */
const realSteps: Steps = {
  hasPackage: async (name) => (await versionsOf(name)).length > 0,
  hasCrate: (name) => hasCrate(name),
  license: (path) => readFileSync(join(import.meta.dirname, "../..", path), "utf8"),
  write(files) {
    const folder = mkdtempSync(join(tmpdir(), "compmd-placeholder-"));
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      writeFileSync(join(folder, file), text);
    }
    return folder;
  },
  npm: runNpm,
  cargo(args, folder) {
    const { status } = spawnSync("cargo", args, { cwd: folder, stdio: "inherit" });
    if (status !== 0) throw new Error(`cargo ${args.join(" ")} failed in ${folder}, exit code ${String(status)}`);
  },
  pause: () => sleep(PAUSE_MS),
  log: (line) => {
    console.log(line);
  },
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  try {
    process.exitCode = await releasePlaceholders(
      args.filter((arg) => arg !== "--dry-run"),
      { dryRun: args.includes("--dry-run") },
      realSteps,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
