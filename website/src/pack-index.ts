// The pack index as the site reads it (the registry companion, section 6; docs/pack-index.md): its list of packs, an
// entry, and the files of a version's demo. The Components page and the playground's `?pack=` read it in the reader's
// browser, from `index.compmd.dev`.

/** CompMD's pack index, its root (the registry companion, section 6.1). */
export const INDEX = "https://index.compmd.dev/v1/";

/** How the index's files are fetched: the page's `fetch`, or a test's. */
export type FetchText = (url: string) => Promise<Response>;

/** A listed pack, as `packs.json` gives it (section 6.3). */
export interface Listed {
  name: string;
  builtIn?: boolean;
  category?: string;
  summary?: string;
  components: string[];
  /** Its newest version's picture, a path under the root. */
  preview?: string;
  /** Its versions, newest first. */
  versions: string[];
}

/** A declared param, as the parse tree writes it (spec §12.1). */
export interface DeclaredParam {
  name: string;
  type: string | { enum: string[] } | { input: unknown };
  optional: boolean;
  default: { kind: string; value: unknown } | null;
  doc: string | null;
}

/** A component an entry describes (section 6.4). */
export interface EntryComponent {
  name: string;
  kind: "compmd" | "code" | "host";
  language?: string;
  signature: { params: DeclaredParam[]; doc?: string; renders?: string[] };
}

/** An entry: what the index says of one version of one pack (section 6.4). */
export interface Entry {
  name: string;
  version: string;
  builtIn?: boolean;
  description?: string;
  license?: string;
  repository?: string;
  homepage?: string;
  category?: string;
  components: EntryComponent[];
  readme?: string;
  demo?: { path: string; files: string[] };
  preview?: string;
}

/** A pack's name as the index lists it, `@scope/name` (the entry's schema). */
const PACK_NAME = /^@[a-z0-9][a-z0-9._~-]*\/[a-z0-9][a-z0-9._~-]*$/;
/** A version as a path segment: semver's characters, no `/`. */
const VERSION = /^[0-9A-Za-z.+-]+$/;

/** Whether `name` is a pack's name the index could list. */
export const isListedName = (name: string): boolean => PACK_NAME.test(name);

/** Whether `version` is a version the index could have. */
export const isListedVersion = (version: string): boolean => VERSION.test(version);

/** Whether `path`, from an entry, is a path in the pack: relative, no `..`, no empty segment. */
export const inPack = (path: string): boolean => path !== "" && !path.startsWith("/") && path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");

/** The URL of a version's file (section 6.5). */
export const fileUrl = (index: string, name: string, version: string, path: string): string => `${index}packs/${name}/${version}/${path}`;

/** Reads the text at `url`, or throws saying what went wrong. */
async function textAt(url: string, fetchText: FetchText): Promise<string> {
  const response = await fetchText(url);
  if (!response.ok) throw new Error(`${url}: ${String(response.status)} ${response.statusText}`);
  return response.text();
}

/** The index's listed packs, from its `packs.json`. */
export async function readLists(index: string, fetchText: FetchText): Promise<Listed[]> {
  return (JSON.parse(await textAt(`${index}packs.json`, fetchText)) as { packs: Listed[] }).packs;
}

/** The newest version the index lists of `name`; throws when it doesn't list the pack. */
export async function newestVersion(index: string, name: string, fetchText: FetchText): Promise<string> {
  const version = (await readLists(index, fetchText)).find((listed) => listed.name === name)?.versions[0];
  if (version === undefined) throw new Error(`the pack index doesn't list ${name}`);
  return version;
}

/** The entry of `name`'s `version`. */
export async function readEntry(index: string, name: string, version: string, fetchText: FetchText): Promise<Entry> {
  return JSON.parse(await textAt(`${index}packs/${name}/${version}.json`, fetchText)) as Entry;
}

/**
 * The files of `entry`'s demo, its own first, by their paths in the pack, as a document's own files.
 *
 * @throws Error when the entry names no demo, names a path outside the pack, or a file can't be read.
 */
export async function readDemo(index: string, entry: Entry, fetchText: FetchText): Promise<{ path: string; files: Record<string, string> }> {
  if (!entry.demo) throw new Error(`${entry.name} ${entry.version} names no demo`);
  const paths = [entry.demo.path, ...entry.demo.files];
  const outside = paths.find((path) => !inPack(path));
  if (outside !== undefined) throw new Error(`${entry.name} ${entry.version}'s entry names ${outside}, which isn't a path in the pack`);
  const texts = await Promise.all([...new Set(paths)].map(async (path) => [path, await textAt(fileUrl(index, entry.name, entry.version, path), fetchText)] as const));
  return { path: entry.demo.path, files: Object.fromEntries(texts) };
}

/** What an import writes to take `name` at `version`: its major version, or its minor one below 1.0.0 (spec §6.4). */
export function importOf(name: string, version: string): string {
  const [major = "0", minor = "0"] = version.split(".");
  return major === "0" ? `${name}@0.${minor}` : `${name}@${major}`;
}
