// The spec version a pack is written for, its `package.json`'s `compmd.spec` (spec §6.4; the registry companion,
// section 2), against the one a CompMD release implements: `release-packs` refuses a pack that release can't load.

import type { Pack } from "./versions.ts";

/** A spec version as a pack writes it: `MAJOR.MINOR`, each a whole number. */
const SPEC = /^(\d+)\.(\d+)$/;
/** A version the processor implements, `compmd::SPEC_VERSION`: a release, `1.0`, or a draft of one, `1.1-draft.4`. */
const IMPLEMENTED = /^(\d+)\.(\d+)(?:-draft\.\d+)?$/;

/** A spec version's major and minor numbers. */
interface SpecNumbers {
  major: number;
  minor: number;
}

const numbersOf = (match: RegExpExecArray | null): SpecNumbers | undefined => (match === null ? undefined : { major: Number(match[1]), minor: Number(match[2]) });

/**
 * The spec version `manifest`, a pack's `package.json` as text, says the pack is written for: its `compmd.spec`, `1.0`
 * when it gives none (or its `compmd` is a path), or the value as written when it isn't `MAJOR.MINOR`.
 *
 * @example
 * packSpec('{"compmd": {"document": "index.comp.md", "spec": "1.1"}}'); // { written: "1.1", version: { major: 1, minor: 1 } }
 * packSpec('{"compmd": "index.comp.md"}'); // { written: "1.0", version: { major: 1, minor: 0 } }
 */
export function packSpec(manifest: string): { written: string; version: SpecNumbers | undefined } {
  const field = (JSON.parse(manifest) as { compmd?: unknown }).compmd;
  if (typeof field !== "object" || field === null || !("spec" in field)) return { written: "1.0", version: { major: 1, minor: 0 } };
  const written = typeof field.spec === "string" ? field.spec : JSON.stringify(field.spec);
  return { written, version: typeof field.spec === "string" ? numbersOf(SPEC.exec(field.spec)) : undefined };
}

/**
 * What stops each of `packs` loading in a CompMD whose processor implements `implemented`, its `SPEC_VERSION`: a
 * `compmd.spec` that isn't a version, or one of another major version or a later minor version. `release` is that
 * CompMD's version, which the problems name. Empty when they all load.
 *
 * @throws Error when `implemented` isn't a version the processor writes.
 * @example
 * specProblems([pack written for 1.1], "1.0", "0.20.0");
 * // ["mermaid is written for spec 1.1, later than 1.0, which CompMD 0.20.0, the latest on npm, implements"]
 */
export function specProblems(packs: readonly Pack[], implemented: string, release: string): string[] {
  const own = numbersOf(IMPLEMENTED.exec(implemented));
  if (own === undefined) throw new Error(`CompMD ${release}'s processor implements "${implemented}", which isn't a spec version`);
  const known = `${String(own.major)}.${String(own.minor)}`;
  return packs.flatMap((pack) => {
    const { written, version } = packSpec(pack.manifest);
    if (version === undefined) return [`${pack.name}'s compmd.spec, ${written}, isn't a spec version MAJOR.MINOR`];
    const stands = version.major !== own.major ? "another major version than" : version.minor > own.minor ? "later than" : undefined;
    return stands === undefined ? [] : [`${pack.name} is written for spec ${written}, ${stands} ${known}, which CompMD ${release}, the latest on npm, implements`];
  });
}
