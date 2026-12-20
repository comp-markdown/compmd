// A pack index, as a client reads it (the registry companion, section 6; docs/pack-index.md): its list of packs, an
// entry, and the files of a version's demo. The website's Components page, the playground's `?pack=` and the Developer
// Tools' Packs read it in the reader's browser.

import { categoryHeading, compareCategories, isCategory } from "./category.ts";
import { namespaceOf, type EntryFunction, type FunctionSummary } from "./pack-functions.ts";

/** CompMD's pack index, its root (the registry companion, section 6.1). */
export const PACK_INDEX = "https://index.compmd.dev/v1/";

/** How the index's files are fetched: the page's `fetch`, or a test's. */
export type FetchText = (url: string) => Promise<Response>;

/** A listed pack, as `packs.json` gives it (section 6.3). */
export interface ListedPack {
  name: string;
  builtIn?: boolean;
  category?: string;
  summary?: string;
  components: string[];
  /** Its newest version's components as a list of components shows them; absent in a `packs.json` written before it. */
  componentSummaries?: ComponentSummary[];
  /** Its newest version's function names; absent when it exports none. */
  functions?: string[];
  /** Its newest version's functions as a list shows them; absent when it exports none. */
  functionSummaries?: FunctionSummary[];
  /** Its newest version's picture, a path under the root. */
  preview?: string;
  /** Its versions, newest first. */
  versions: string[];
  /** CompMD's own index's key, which the companion doesn't define: its npm downloads, when counted. */
  downloads?: Downloads;
}

/**
 * A component as `packs.json` summarises it (section 6.3): one that names no parent and is on no other's card, its parts
 * and the components on its card named on it.
 */
export interface ComponentSummary {
  name: string;
  /** The first line of its signature's `doc`. */
  summary?: string;
  /** Its own picture, a path under the root. */
  preview?: string;
  category?: string;
  parts?: string[];
  /** The components on its card (the entry's `cards`), in order. */
  also?: string[];
  /** Its signature's keywords, then those of the components in `also`, then its pack's, `compmd` and `compmd-pack` aside. */
  keywords?: string[];
}

/** A pack's npm downloads over the last week and the last month: a trend, since npm counts CI and mirrors too. */
export interface Downloads {
  week: number;
  month: number;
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
  /** As the parse tree writes it (spec §12.1), with how tools list the component when it says (spec §7.3). */
  signature: { params: DeclaredParam[]; doc?: string; renders?: string[] } & Listing;
  /** The same, in the entries CompMD's own index wrote for the built-ins before signatures gave them; entries never change. */
  category?: string;
  parent?: string;
  keywords?: string[];
}

/** How tools list a component (spec §7.3): the component it is meaningful only inside, its category, words a search finds it by. */
export interface Listing {
  parent?: string;
  category?: string;
  keywords?: string[];
}

/** How `component`'s signature lists it, else what its entry says, for one written before signatures gave it. */
const listingOf = (component: EntryComponent): { [Key in keyof Listing]-?: Listing[Key] | undefined } => ({
  parent: component.signature.parent ?? component.parent,
  category: component.signature.category ?? component.category,
  keywords: component.signature.keywords ?? component.keywords,
});

/** An entry: what the index says of one version of one pack (section 6.4). */
export interface Entry {
  name: string;
  version: string;
  builtIn?: boolean;
  description?: string;
  license?: string;
  repository?: string;
  homepage?: string;
  keywords?: string[];
  category?: string;
  components: EntryComponent[];
  /** The functions its document exports (spec §7.9); absent when it exports none. */
  functions?: EntryFunction[];
  readme?: string;
  demo?: { path: string; files: string[] };
  preview?: string;
  /** A picture of each component by its name, a path in the pack (section 6.4). */
  previews?: Record<string, string>;
  /** Each shared card by its component's name: the components on it, in order (section 6.4). */
  cards?: Record<string, string[]>;
}

/**
 * A component as the list of components shows it: a card of its own, whatever pack gives it (decided in CR-284). A
 * pack's functions have one card together, named by their namespace (docs/expression-functions.md, decision 7).
 */
export interface ComponentCard {
  name: string;
  /** On the card of a pack's functions alone: their names, which a search finds it by. */
  functions?: string[];
  /** The first line of its signature's `doc`. */
  summary?: string;
  /** The pack that gives it, and the version shown. */
  pack: string;
  version: string;
  /** The group the list shows it in: its own category, else its pack's, else `other`. */
  group: string;
  /** Its picture, a path under the index's root: its own, else its pack's. */
  picture?: string;
  /** The components meaningful only inside it (`tab` in `tabs`), which have no card of their own. */
  parts: string[];
  /** Kinds of it its pack shares its card with (`qr-wifi` on `qr-code`'s), which have no card of their own. */
  also: string[];
  /** Words a search finds it by: its own, those of the components in `also`, and its pack's, `compmd` and `compmd-pack` aside. */
  keywords: string[];
  /** Its pack's npm downloads over the last week, when counted. */
  weeklyDownloads?: number;
}

/** The packs' own keywords that say nothing of a component. */
const EVERY_PACK = new Set(["compmd", "compmd-pack"]);

/**
 * The cards of `entry`'s components, in its order: each its own picture, else the pack's; a component with a parent
 * named among its parent's `parts`, and one on another's shared card among its `also`, with no card of its own.
 * `downloads` are its pack's, from `packs.json`, which each card shows: a component's are its pack's.
 */
export function cardsOf(entry: Entry, downloads?: Downloads): ComponentCard[] {
  const under = (path: string) => `packs/${entry.name}/${entry.version}/${path}`;
  const packKeywords = (entry.keywords ?? []).filter((keyword) => !EVERY_PACK.has(keyword));
  const functions = functionsCard(
    { name: entry.name, version: entry.version, category: entry.category, summary: entry.description, picture: entry.preview === undefined ? undefined : under(entry.preview), keywords: packKeywords, downloads },
    (entry.functions ?? []).map(({ name }) => name),
  );
  const onCards = new Set(Object.values(entry.cards ?? {}).flat());
  const keywordsOf = (name: string): string[] => {
    const component = entry.components.find((other) => other.name === name);
    return component === undefined ? [] : (listingOf(component).keywords ?? []);
  };
  const components = entry.components
    .filter((component) => listingOf(component).parent === undefined && !onCards.has(component.name))
    .map((component) => {
      const listing = listingOf(component);
      const summary = component.signature.doc?.split("\n")[0]?.trim();
      const picture = entry.previews?.[component.name] ?? entry.preview;
      const also = entry.cards?.[component.name] ?? [];
      return {
        name: component.name,
        ...(summary ? { summary } : {}),
        pack: entry.name,
        version: entry.version,
        group: [listing.category, entry.category].find(isCategory) ?? "other",
        ...(picture === undefined ? {} : { picture: under(picture) }),
        parts: entry.components.filter((part) => listingOf(part).parent === component.name).map((part) => part.name),
        also: [...also],
        keywords: [...new Set([...(listing.keywords ?? []), ...also.flatMap(keywordsOf), ...packKeywords])],
        ...(downloads === undefined ? {} : { weeklyDownloads: downloads.week }),
      };
    });
  return [...components, ...functions];
}

/** What a card of a pack's functions shows of its pack. */
interface FunctionsPack {
  name: string;
  version: string;
  category: string | undefined;
  summary: string | undefined;
  /** A path under the index's root. */
  picture: string | undefined;
  keywords: string[];
  downloads: Downloads | undefined;
}

/** The card of a pack's `functions`, named by their namespace, in its pack's group, with its picture; none for none. */
function functionsCard(pack: FunctionsPack, functions: readonly string[]): ComponentCard[] {
  if (functions.length === 0) return [];
  return [
    {
      name: namespaceOf(pack.name),
      functions: [...functions],
      ...(pack.summary ? { summary: pack.summary } : {}),
      pack: pack.name,
      version: pack.version,
      group: isCategory(pack.category) ? pack.category : "other",
      ...(pack.picture === undefined ? {} : { picture: pack.picture }),
      parts: [],
      also: [],
      keywords: pack.keywords,
      ...(pack.downloads === undefined ? {} : { weeklyDownloads: pack.downloads.week }),
    },
  ];
}

/**
 * The cards of `listed`'s components, from its `componentSummaries` in `packs.json`, with no entry read: each its own
 * picture, else the pack's; its own category, else the pack's. Then the card of its functions, from its `functions`.
 * None when the list has no summaries.
 */
export function cardsOfListed(listed: ListedPack): ComponentCard[] {
  const version = listed.versions[0];
  if (version === undefined || listed.componentSummaries === undefined) return [];
  const functions = functionsCard({ name: listed.name, version, category: listed.category, summary: listed.summary, picture: listed.preview, keywords: [], downloads: listed.downloads }, listed.functions ?? []);
  const components = listed.componentSummaries.map((component) => {
    const picture = component.preview ?? listed.preview;
    return {
      name: component.name,
      ...(component.summary ? { summary: component.summary } : {}),
      pack: listed.name,
      version,
      group: [component.category, listed.category].find(isCategory) ?? "other",
      ...(picture === undefined ? {} : { picture }),
      parts: component.parts ?? [],
      also: component.also ?? [],
      keywords: component.keywords ?? [],
      ...(listed.downloads === undefined ? {} : { weeklyDownloads: listed.downloads.week }),
    };
  });
  return [...components, ...functions];
}

/** A group's cards, as a list shows them. */
export interface CardSection {
  group: string;
  cards: ComponentCard[];
}

/**
 * The cards a filter keeps, by group in the list's order, each group's by name, a group with none left out. A card is
 * kept when each of `filter`'s words is in its name, summary, pack, group, parts, kinds, functions or keywords, ignoring
 * case.
 */
export function groupCards(cards: readonly ComponentCard[], filter: string): CardSection[] {
  const kept = filterCards(cards, filter);
  const groups = [...new Set(kept.map((card) => card.group))].sort(compareCategories);
  return groups.map((group) => ({ group, cards: kept.filter((card) => card.group === group).sort(byName) }));
}

/** How a list of components orders its cards: by category, in groups; or in one list, the most downloaded first, or by name. */
export type CardOrder = "category" | "downloads" | "name";

/**
 * The cards a filter keeps, in one list: the most downloaded first, cards with no count last, ties by name; or by name.
 * `groupCards` orders them by category.
 */
export function sortCards(cards: readonly ComponentCard[], filter: string, order: Exclude<CardOrder, "category">): ComponentCard[] {
  const kept = filterCards(cards, filter);
  if (order === "name") return kept.sort(byName);
  return kept.sort((a, b) => (b.weeklyDownloads ?? -1) - (a.weeklyDownloads ?? -1) || byName(a, b));
}

/** The cards each of `filter`'s words is in: their name, summary, pack, group, parts, kinds, functions or keywords, ignoring case. */
function filterCards(cards: readonly ComponentCard[], filter: string): ComponentCard[] {
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    const text = [card.name, card.summary ?? "", card.pack, card.group, categoryHeading(card.group), ...card.parts, ...card.also, ...(card.functions ?? []), ...card.keywords].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

const byName = (a: ComponentCard, b: ComponentCard): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || (a.pack < b.pack ? -1 : a.pack > b.pack ? 1 : 0);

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
export async function readLists(index: string, fetchText: FetchText): Promise<ListedPack[]> {
  return (JSON.parse(await textAt(`${index}packs.json`, fetchText)) as { packs: ListedPack[] }).packs;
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

/** A listed pack's demo, as {@link readDemo} reads it from the index. */
export interface Demo {
  /** The demo document's path in the pack. */
  path: string;
  /** Its text files, its own first, by their paths in the pack: the document's own files, which processing reads. */
  files: Record<string, string>;
  /** Its other files (a PDF a file param names), by their paths in the pack, which the host gives a use. */
  binary: Record<string, Uint8Array<ArrayBuffer>>;
  /** Each file's media type, as the index served it (its `Content-Type`), by its path: a host takes a given image by it. */
  types: Record<string, string>;
}

/** The bytes at `url`, with the media type it was served as, or throws saying what went wrong. */
async function bytesAt(url: string, fetchText: FetchText): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string }> {
  const response = await fetchText(url);
  if (!response.ok) throw new Error(`${url}: ${String(response.status)} ${response.statusText}`);
  const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
  return { bytes: new Uint8Array(await response.arrayBuffer()), type };
}

/** `bytes` as UTF-8 text, or `undefined` when they aren't, as a host checks a pack's files (the companion, section 3). */
function utf8Of(bytes: Uint8Array): string | undefined {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

/**
 * The files of `entry`'s demo, by their paths in the pack: those that are text, its own first, as a document's own
 * files, and the others as bytes.
 *
 * @throws Error when the entry names no demo, names a path outside the pack, a file can't be read, or the demo
 *   document isn't text.
 */
export async function readDemo(index: string, entry: Entry, fetchText: FetchText): Promise<Demo> {
  if (!entry.demo) throw new Error(`${entry.name} ${entry.version} names no demo`);
  const paths = [entry.demo.path, ...entry.demo.files];
  const outside = paths.find((path) => !inPack(path));
  if (outside !== undefined) throw new Error(`${entry.name} ${entry.version}'s entry names ${outside}, which isn't a path in the pack`);
  const read = await Promise.all([...new Set(paths)].map(async (path) => [path, await bytesAt(fileUrl(index, entry.name, entry.version, path), fetchText)] as const));
  const files: Record<string, string> = {};
  const binary: Record<string, Uint8Array<ArrayBuffer>> = {};
  const types: Record<string, string> = {};
  for (const [path, { bytes, type }] of read) {
    const text = utf8Of(bytes);
    if (text === undefined) binary[path] = bytes;
    else files[path] = text;
    if (type !== "") types[path] = type;
  }
  if (files[entry.demo.path] === undefined) throw new Error(`${entry.name} ${entry.version}'s demo, ${entry.demo.path}, isn't text`);
  return { path: entry.demo.path, files, binary, types };
}

/**
 * The file of `demo` at `url`, the address one of its destinations resolved to, read against the demo document's
 * path, as a host's document folder gives it (`@compmd/sandbox`'s `files`), of the type the index served it as: so a
 * use's file param, or an image, reads the demo's own file, not one beside the page. `undefined` for an address that
 * isn't one of its files.
 *
 * @example
 * const files = demoFiles(await readDemo(PACK_INDEX, entry, fetch));
 * sandbox.open(container, { components, files });
 */
export function demoFiles(demo: Demo): (url: string) => Promise<Blob | undefined> {
  const base = new URL(demo.path, "file:///");
  return (url) => {
    const at = new URL(url, base);
    const path = at.protocol === "file:" ? decodeURIComponent(at.pathname.slice(1)) : "";
    const content = demo.files[path] ?? demo.binary[path];
    return Promise.resolve(content === undefined ? undefined : new Blob([content], { type: demo.types[path] ?? "" }));
  };
}

/** What an import writes to take `name` at `version`: its major version, or its minor one below 1.0.0 (spec §6.4). */
export function importOf(name: string, version: string): string {
  const [major = "0", minor = "0"] = version.split(".");
  return major === "0" ? `${name}@0.${minor}` : `${name}@${major}`;
}

/**
 * The frontmatter's `md` key that imports `components` and `functions` of `name` at `version`, for a writer to copy;
 * each key only when it takes something, as an import needs one of them (spec §6.1).
 *
 * @example
 * importYaml("@comp-markdown/chart", "1.2.0", ["chart"]);
 * // 'md:\n  import:\n    - from: "@comp-markdown/chart@1"\n      names: [chart]'
 */
export function importYaml(name: string, version: string, components: readonly string[], functions: readonly string[] = []): string {
  const taken = [components.length > 0 ? `\n      names: [${components.join(", ")}]` : "", functions.length > 0 ? `\n      functions: [${functions.join(", ")}]` : ""];
  return `md:\n  import:\n    - from: "${importOf(name, version)}"${taken.join("")}`;
}

/** The category a list shows `listed` under: its own, or `other` for a value that isn't a category or none (the companion). */
export const listedCategory = (listed: ListedPack): string => (isCategory(listed.category) ? listed.category : "other");

/** A category's packs, as a list shows them. */
export interface ListedGroup {
  category: string;
  packs: ListedPack[];
}

/**
 * The packs a filter keeps, by category, the known ones in their order, then any other by name, then `other`; a
 * category with none left out. A pack is kept when each of `filter`'s words is in its name, summary, components,
 * functions or category, ignoring case.
 */
export function groupListed(packs: readonly ListedPack[], filter: string): ListedGroup[] {
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const kept = packs.filter((pack) => {
    const text = [pack.name, pack.summary ?? "", listedCategory(pack), categoryHeading(listedCategory(pack)), ...pack.components, ...(pack.functions ?? [])].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const categories = [...new Set(kept.map(listedCategory))].sort(compareCategories);
  return categories.map((category) => ({ category, packs: kept.filter((pack) => listedCategory(pack) === category) }));
}
