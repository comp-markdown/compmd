// `cargo make deprecate-placeholders [pack]...` (RELEASING.md, *New packs*): once a pack's first version is out, its
// placeholders (`0.0.0`, and `0.0.0-…` that staging left) are deprecated on npm, so installs and the pack index skip
// them. Every pack of `compmd-packs/versions.json` unless some are named; a placeholder deprecated already, or of a
// pack with no version yet, is left as it is. With `--dry-run` it says what it would do, and does nothing.
//
//   node tools/packs/deprecate-placeholders.ts [--dry-run] [pack]...

import { join } from "node:path";
import { npmCommand, runNpm, type RunNpm } from "./npm.ts";
import { isPackName, packageOf } from "./placeholder.ts";
import { publishedOf, type PublishedVersion } from "./registry.ts";
import { readPacks } from "./versions.ts";

/** What `deprecatePlaceholders` does through: each a stub in its tests. */
export interface Steps {
  /** The versions npm has of the package, with their deprecations. */
  published(name: string): Promise<PublishedVersion[]>;
  npm: RunNpm;
  log(line: string): void;
}

/** Whether `version` is a placeholder's: `0.0.0`, or a prerelease of it. */
export const isPlaceholder = (version: string): boolean => /^0\.0\.0(?:-|$)/.test(version);

/** The oldest of `versions` by their numbers, for the message that says what to install instead. */
function oldest(versions: readonly string[]): string | undefined {
  const numbers = (version: string) => version.split(/[.-]/).slice(0, 3).map(Number);
  return [...versions].sort((a, b) => {
    const [x, y] = [numbers(a), numbers(b)];
    return (x[0] ?? 0) - (y[0] ?? 0) || (x[1] ?? 0) - (y[1] ?? 0) || (x[2] ?? 0) - (y[2] ?? 0);
  })[0];
}

/** npm's arguments that deprecate `name`'s `version`, saying to install `first` or later. */
export const deprecateArgs = (name: string, version: string, first: string): string[] => ["deprecate", `${name}@${version}`, `A placeholder with no code: install ${first} or later`];

/**
 * Deprecates the placeholders of each of `packs` that has a version of its own.
 *
 * @returns The exit code: 0, or 2 for a name that isn't a pack's (nothing done then).
 * @throws Error when npm or the registry fails, after the placeholders before it are done.
 */
export async function deprecatePlaceholders(packs: readonly string[], options: { dryRun: boolean }, steps: Steps): Promise<number> {
  const wrong = packs.filter((pack) => !isPackName(pack));
  if (wrong.length > 0) {
    steps.log(`not a pack's name: ${wrong.join(", ")} (lowercase words joined by "-", as link-card)`);
    return 2;
  }
  let deprecated = 0;
  for (const pack of packs) {
    const name = packageOf(pack);
    const published = await steps.published(name);
    const first = oldest(published.map(({ version }) => version).filter((version) => !isPlaceholder(version)));
    const waiting = published.filter(({ version, deprecated: already }) => isPlaceholder(version) && already === undefined);
    if (waiting.length === 0) continue;
    if (first === undefined) {
      steps.log(`${name}: no version of its own yet, its placeholders left as they are`);
      continue;
    }
    for (const { version } of waiting) {
      const args = deprecateArgs(name, version, first);
      if (options.dryRun) steps.log(`${name}@${version}: would run ${npmCommand(args).join(" ")}`);
      else {
        steps.npm(args);
        steps.log(`${name}@${version}: deprecated, pointing to ${first}`);
      }
      deprecated += 1;
    }
  }
  if (deprecated === 0) steps.log("no placeholder to deprecate");
  return 0;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const named = args.filter((arg) => arg !== "--dry-run");
  const packs = named.length > 0 ? named : Object.keys(readPacks(join(import.meta.dirname, "../..")).versions);
  try {
    process.exitCode = await deprecatePlaceholders(packs, { dryRun: args.includes("--dry-run") }, {
      published: (name) => publishedOf(name),
      npm: runNpm,
      log: (line) => {
        console.log(line);
      },
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
