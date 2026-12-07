// Every pack is in the pack index (RELEASING.md, *A new pack*): each pack of `compmd-packs/` is listed in the index's
// `listing.json`, whose own check refuses a pack npm doesn't have, so a finished pack can't be left unpublished. A pack
// before its first release is named in `compmd-packs/unreleased.json` instead, and its first release removes it there.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packageOf } from "./placeholder.ts";

/** The packs' folder; `versions.ts` names it too, and imports this module, so it isn't imported from there. */
const PACKS = "compmd-packs";
/** The pack index's listing, the submodule's, relative to the repository. */
export const LISTING = "compmd-index/listing.json";
/** The packs before their first release, by their folders' names, relative to the repository. */
export const UNRELEASED = `${PACKS}/unreleased.json`;

/**
 * What keeps `packs` from being each either listed or unreleased: a pack in neither, or one in both (its first release
 * is out, so the name is left over). `listed` holds npm names, `@comp-markdown/card`; `packs` and `unreleased` folders'.
 *
 * @example
 * listingErrors(["card", "dial"], new Set(["@comp-markdown/card"]), []);
 * // ["compmd-packs/dial isn't in the pack index: …"]
 */
export function listingErrors(packs: readonly string[], listed: ReadonlySet<string>, unreleased: readonly string[]): string[] {
  return packs.flatMap((pack) => {
    const isListed = listed.has(packageOf(pack));
    const isUnreleased = unreleased.includes(pack);
    if (!isListed && !isUnreleased) {
      return [`${PACKS}/${pack} isn't in the pack index: release it and list it (RELEASING.md, *A new pack*), or name it in ${UNRELEASED} until its first release`];
    }
    if (isListed && isUnreleased) return [`${UNRELEASED} names ${pack}, which the pack index lists: its first release is out, so take it out`];
    return [];
  });
}

/** The npm names `listing.json` lists, and the packs `unreleased.json` names, in the repository at `root`. */
export function readListing(root: string): { listed: Set<string>; unreleased: string[] } {
  const listing = JSON.parse(readFileSync(join(root, LISTING), "utf8")) as { packs: { name: string }[] };
  const unreleased = JSON.parse(readFileSync(join(root, UNRELEASED), "utf8")) as string[];
  return { listed: new Set(listing.packs.map(({ name }) => name)), unreleased };
}
