// A listed pack's demo, which `?pack=@scope/name` opens (docs/pack-index.md, I11; the Components page's Try it): read
// from the pack index (`@compmd/registry`'s reader), its entry and the files its demo reads, as the document's own. The
// demo imports its pack by name, so the tools fetch the pack from npm, as for any document.

import { demoFiles, isListedName, isListedVersion, newestVersion, PACK_INDEX as INDEX, readDemo, readEntry, type FetchText } from "@compmd/registry";
import { example, type Example } from "./documents.ts";

export { INDEX, type FetchText };

/** The pack, and its version when one is named, that a playground address names: `?pack=@scope/name&version=1.2.0`. */
export interface ListedPackAddress {
  name: string;
  version?: string;
}

/** What `search` names with `pack` and `version`, or nothing when it names no pack, or not one the index could list. */
export function listedPackOf(search: string): ListedPackAddress | undefined {
  const params = new URLSearchParams(search);
  const name = params.get("pack");
  const version = params.get("version");
  if (name === null || !isListedName(name) || (version !== null && !isListedVersion(version))) return undefined;
  return version === null ? { name } : { name, version };
}

/** The playground's address for `pack`'s demo. */
export const addressOf = ({ name, version }: ListedPackAddress): string => `?pack=${name}${version === undefined ? "" : `&version=${version}`}`;

/**
 * The demo of the listed pack `pack` names, as the playground opens it: its entry's (the newest version's when it
 * names none), with the files it reads, read from the index at `index`, which its page's host gives its uses' file
 * params too.
 *
 * @throws Error saying why, when the index doesn't list the pack or the version, the entry names no demo, or a file
 *   can't be read.
 * @example
 * const demo = await listedDemo({ name: "@comp-markdown/chart" }, INDEX, fetch);
 * tools.open(demo);
 */
export async function listedDemo(pack: ListedPackAddress, index: string, fetchText: FetchText): Promise<Example> {
  const version = pack.version ?? (await newestVersion(index, pack.name, fetchText));
  const entry = await readEntry(index, pack.name, version, fetchText);
  const demo = await readDemo(index, entry, fetchText);
  return {
    ...example(`pack:${pack.name}`, `${pack.name} ${version}: its demo`, { path: demo.path, files: demo.files, now: new Date().toISOString() }),
    address: addressOf({ name: pack.name, version }),
    hostFiles: demoFiles(demo),
  };
}

/** A document of `text` in the menu's place of `pack`'s demo, until the demo opens or when it can't. */
const noticeFor = (pack: ListedPackAddress, text: string): Example => ({
  ...example(`pack:${pack.name}`, `${pack.name}: its demo`, { path: "demo.comp.md", files: { "demo.comp.md": text }, now: new Date().toISOString() }),
  address: addressOf(pack),
});

/** A document saying the demo of `pack` is being read from the index: what the playground shows until it is. */
export const openingDemo = (pack: ListedPackAddress): Example => noticeFor(pack, `# Opening ${pack.name}'s demo\n\nIt is being read from the pack index.\n`);

/** A document saying the demo of `pack` couldn't be opened, and why: what the playground opens instead. */
export const unopenedDemo = (pack: ListedPackAddress, reason: string): Example =>
  noticeFor(pack, `# ${pack.name}'s demo couldn't be opened\n\n\`\`\`\`text\n${reason.replaceAll("````", "")}\n\`\`\`\`\n\nThe pack index is at <${INDEX}>.\n`);
