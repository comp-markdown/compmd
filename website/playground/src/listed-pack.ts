// A listed pack's demo, which `?pack=@scope/name` opens (docs/pack-index.md, I11; the Components page's Try it): read
// from the pack index (the registry companion, section 6), its entry and the files its demo reads, as the document's own.
// The demo imports its pack by name, so the tools fetch the pack from npm, as for any document.

import { example, type Example } from "./documents.ts";

/** CompMD's pack index, its root (the registry companion, section 6.1). */
export const INDEX = "https://index.compmd.dev/v1/";

/** A pack's name as the index lists it, `@scope/name` (the entry's schema). */
const PACK_NAME = /^@[a-z0-9][a-z0-9._~-]*\/[a-z0-9][a-z0-9._~-]*$/;
/** A version as a path segment: semver's characters, no `/`. */
const VERSION = /^[0-9A-Za-z.+-]+$/;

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
  if (name === null || !PACK_NAME.test(name) || (version !== null && !VERSION.test(version))) return undefined;
  return version === null ? { name } : { name, version };
}

/** The playground's address for `pack`'s demo. */
export const addressOf = ({ name, version }: ListedPackAddress): string => `?pack=${name}${version === undefined ? "" : `&version=${version}`}`;

/** What the index's `packs.json` and an entry say that the demo needs (the registry companion, sections 6.3 and 6.4). */
interface Lists {
  packs: { name: string; versions: string[] }[];
}
interface Entry {
  name: string;
  version: string;
  demo?: { path: string; files: string[] };
}

/** Whether `path`, from an entry, is a path in the pack: relative, no `..`, no empty segment. */
const inPack = (path: string): boolean => path !== "" && !path.startsWith("/") && path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");

/** How the index's files are fetched: the page's `fetch`, or a test's. */
export type FetchText = (url: string) => Promise<Response>;

/** Reads the text at `url`, or throws saying what went wrong. */
async function textAt(url: string, fetchText: FetchText): Promise<string> {
  const response = await fetchText(url);
  if (!response.ok) throw new Error(`${url}: ${String(response.status)} ${response.statusText}`);
  return response.text();
}

/**
 * The demo of the listed pack `pack` names, as the playground opens it: its entry's (the newest version's when it
 * names none), with the files it reads, read from the index at `index`.
 *
 * @throws Error saying why, when the index doesn't list the pack or the version, the entry names no demo, or a file
 *   can't be read.
 * @example
 * const demo = await listedDemo({ name: "@comp-markdown/chart" }, INDEX, fetch);
 * tools.open(demo);
 */
export async function listedDemo(pack: ListedPackAddress, index: string, fetchText: FetchText): Promise<Example> {
  const version = pack.version ?? (JSON.parse(await textAt(`${index}packs.json`, fetchText)) as Lists).packs.find(({ name }) => name === pack.name)?.versions[0];
  if (version === undefined) throw new Error(`the pack index doesn't list ${pack.name}`);
  const folder = `${index}packs/${pack.name}/${version}`;
  const entry = JSON.parse(await textAt(`${folder}.json`, fetchText)) as Entry;
  if (!entry.demo) throw new Error(`${pack.name} ${version} names no demo`);
  const paths = [entry.demo.path, ...entry.demo.files];
  const outside = paths.find((path) => !inPack(path));
  if (outside !== undefined) throw new Error(`${pack.name} ${version}'s entry names ${outside}, which isn't a path in the pack`);
  const files = Object.fromEntries(await Promise.all([...new Set(paths)].map(async (path) => [path, await textAt(`${folder}/${path}`, fetchText)] as const)));
  return {
    ...example(`pack:${pack.name}`, `${pack.name} ${version}: its demo`, { path: entry.demo.path, files, now: new Date().toISOString() }),
    address: addressOf({ name: pack.name, version }),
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
