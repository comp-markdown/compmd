// `cargo make release-check <version> [<spec version>]`: before a release's version commit (RELEASING.md, *Prepare*),
// every place still at another version, all at once, in seconds, with no build. With a spec version, `SPEC_VERSION`
// and its copies are checked against it too; without one, the copies against `SPEC_VERSION` as it is. With no
// argument, as `ci` runs it, every place against the repository's own version, `@compmd/render`'s.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { versionProblems, type ReadFile } from "./release-versions.ts";
import { SPEC_SOURCE, specCopyProblems, specVersionIn } from "./spec-version-copies.ts";

const USAGE = "usage: cargo make release-check [<version> [<spec version>]], e.g. 1.2.0 1.2; with none, the repository's own version";

/** The file whose `version` is the repository's own: the first package a release lists. */
export const VERSION_SOURCE = "npm-packages/render/package.json";

/**
 * Every place not at `version`, or at `spec` for the spec version's (by default `SPEC_VERSION` as it is), one line each.
 *
 * @example
 * releaseProblems(read, "1.2.0", "1.2"); // ["crates/processor/src/lib.rs defines SPEC_VERSION 1.1, not 1.2", …]
 */
export function releaseProblems(read: ReadFile, version: string, spec?: string): string[] {
  const defined = specVersionIn(read(SPEC_SOURCE));
  const wanted = spec ?? defined;
  const source = defined === wanted ? [] : [`${SPEC_SOURCE} defines SPEC_VERSION ${defined ?? "nowhere"}, not ${wanted ?? ""}`];
  return [...versionProblems(read, version), ...source, ...(wanted === undefined ? [] : specCopyProblems(read, wanted))];
}

/** The command: prints every place to change and exits 1, or says all are at the version and exits 0. */
export function runReleaseCheck(root: string, args: readonly string[]): number {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const [version = (JSON.parse(read(VERSION_SOURCE)) as { version: string }).version, spec, ...rest] = args;
  if (!/^\d+\.\d+\.\d+$/.test(version) || rest.length > 0) {
    console.error(USAGE);
    return 2;
  }
  const problems = releaseProblems(read, version, spec);
  if (problems.length === 0) {
    console.log(`Every place is at ${version}${spec === undefined ? "" : `, and the spec version at ${spec}`}.`);
    return 0;
  }
  console.error(`${String(problems.length)} to change for ${version}:\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
  return 1;
}

if (import.meta.main) process.exitCode = runReleaseCheck(join(import.meta.dirname, "../.."), process.argv.slice(2));
