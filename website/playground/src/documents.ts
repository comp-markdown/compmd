// The documents the editor opens, each showing one side of CompMD, bundled with everything they need: their files,
// packs, remote and host data. The packs come from its configuration, `compmd.config.json`, which `@compmd/vite` reads
// at the site's build; a pack a document imports that the configuration doesn't have is fetched from npm, which it
// names as its registry.

import type { DevtoolsDocument, SupportingFile } from "@compmd/devtools";
import type { RemoteResponse, PackRelease, Request } from "@compmd/processor";
import { request as configured } from "virtual:compmd";

/** A document of the menu, as the tools open it. */
export interface Example extends DevtoolsDocument {
  /** What `?doc=` names it by. */
  id: string;
  /** The playground's address for it, when it isn't `?doc=<id>`: a listed pack's demo's `?pack=`. */
  address?: string;
  name: string;
  files: SupportingFile[];
}

/** Files bundled as text, by path from this file. */
type Bundle = Record<string, string>;

const COMPLETE = "../../../conformance/examples/complete-example-expanded/";
const CHANGELOG = "../../../npm-packages/wasm/bench/fixtures/changelog/";
const NOTES = "../../../npm-packages/wasm/bench/fixtures/notes/";
const EXAMPLES_DIR = "../examples/";
const SITE_CONTENT = "../../content/";

const bundled = {
  complete: import.meta.glob("../../../conformance/examples/complete-example-expanded/**/*", { query: "?raw", import: "default", eager: true }),
  changelog: import.meta.glob("../../../npm-packages/wasm/bench/fixtures/changelog/*", { query: "?raw", import: "default", eager: true }),
  // The notes alone: their pack holds signatures only, and the examples' charts implement them.
  notes: import.meta.glob("../../../npm-packages/wasm/bench/fixtures/notes/notes.comp.md", { query: "?raw", import: "default", eager: true }),
  // The charts are a pack of the configuration, which `virtual:compmd` brings.
  examples: import.meta.glob(["../examples/**/*", "!../examples/charts/**"], { query: "?raw", import: "default", eager: true }),
  // The website's hero, the book club, with the files beside it; its `stars` are the site's pack, which the
  // configuration brings too.
  club: import.meta.glob(["../../content/hero.comp.md", "../../content/club.csv", "../../content/shelf.js"], { query: "?raw", import: "default", eager: true }),
  // The guides' documents, which their **Try it** links open (`?doc=guides/<book>/<example>`); but a pack's own
  // document, `index.comp.md`, which imports its built module and renders only where the pack is built, the
  // document of an app's own components, which only that app has, and the wireframes, whose pack isn't on npm yet.
  guides: import.meta.glob(
    [
      "../../../guides/*/examples/*/*.comp.md",
      "!../../../guides/*/examples/*/index.comp.md",
      "!../../../guides/developers/examples/own-components/*.comp.md",
      "!../../../guides/authors/examples/wireframes/*.comp.md",
    ],
    {
      query: "?raw",
      import: "default",
      eager: true,
    },
  ),
  // What a guide's document reads in its folder: its data beside it, the documents it imports in a folder below, and,
  // in the Author's Guide, the components it imports. Not an app's own files (its code, its page, its configuration),
  // which the playground has no use for.
  guideFiles: import.meta.glob(
    [
      "../../../guides/*/examples/*/**/*.{csv,tsv,json,yaml,yml,txt}",
      "../../../guides/*/examples/*/*/**/*.comp.md",
      "../../../guides/authors/examples/*/**/*.{jsx,tsx,svelte}",
      "!**/package.json",
      "!**/compmd.config.json",
      "!**/tsconfig.json",
    ],
    {
      query: "?raw",
      import: "default",
      eager: true,
    },
  ),
} as Record<string, Bundle>;

/** The files of `bundle` under `dir`, by their path from it. */
function filesIn(bundle: Bundle | undefined, dir: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(bundle ?? {})
      .filter(([path]) => path.startsWith(dir))
      .map(([path, text]) => [path.slice(dir.length), text]),
  );
}

/** The files of the editor's own example in `examples/<dir>/`. */
const own = (dir: string) => filesIn(bundled.examples, `${EXAMPLES_DIR}${dir}/`);

interface CaseContext {
  now: string;
  allowedOrigins: string[];
  registry: Record<string, { version: string; path: string; integrity: string }[]>;
  urls: Record<string, string>;
  host: Record<string, string>;
}

/** The files of the complete example's folder that are its conformance case's, not the document's. */
const CASE_FILES = new Set(["case.json", "context.json", "expanded.json"]);

/** The spec's complete example, with the packs, remote and host data its conformance case gives. */
function completeExample(): Request {
  const folder = filesIn(bundled.complete, COMPLETE);
  const context = JSON.parse(folder["context.json"] ?? "{}") as CaseContext;
  const packs: Record<string, PackRelease[]> = {};
  for (const [pack, releases] of Object.entries(context.registry)) {
    packs[pack] = releases.map(({ version, path, integrity }) => ({ version, integrity, files: filesIn(bundled.complete, `${COMPLETE}${path}/`) }));
  }
  // The case's remote and host data are files of its folder, which the document reads as what they stand for.
  const standIns = new Set([...Object.values(context.urls), ...Object.values(context.host)]);
  const files = Object.fromEntries(Object.entries(folder).filter(([path]) => !CASE_FILES.has(path) && !standIns.has(path) && !path.startsWith("registry/")));
  const fetched = (file: string): RemoteResponse => ({ text: folder[file] ?? "", contentType: "application/json" });
  return {
    path: "input.comp.md",
    files,
    packs,
    allowedOrigins: context.allowedOrigins,
    remote: Object.fromEntries(Object.entries(context.urls).map(([url, file]) => [url, fetched(file)])),
    host: Object.fromEntries(Object.entries(context.host).map(([source, file]) => [source, JSON.parse(folder[file] ?? "null") as unknown])),
    now: context.now,
  };
}

/** The examples' charts, an ambient pack of the configuration, under the name the field notes give theirs. */
const CHARTS_PACK = "@preview/charts";

/** The pack of hand-drawn diagrams, made with `@compmd/create-pack`: one built module, which the sandbox loads by URL. */
const DIAGRAMS_PACK = "@preview/minimermaid";

/**
 * What `request`'s document reads besides itself: its folder's other files, which the reader can edit, then its packs'
 * files and its remote and host data, read-only.
 */
export function supportingFiles(request: Request): SupportingFile[] {
  const files = Object.entries(request.files ?? {})
    .filter(([path]) => path !== request.path)
    .map(([name, text]) => ({ name, text, path: name }));
  // A built module's text isn't given to the processor, which loads it by its place: an empty file says nothing.
  const packs = Object.entries(request.packs ?? {}).flatMap(([pack, releases]) =>
    releases.flatMap(({ version, files: packFiles }) =>
      Object.entries(packFiles)
        .filter(([, text]) => text !== "")
        .map(([path, text]) => ({ name: `${pack}@${version}/${path}`, text })),
    ),
  );
  const remote = Object.entries(request.remote ?? {}).map(([url, { text }]) => ({ name: url, text }));
  const host = Object.entries(request.host ?? {}).map(([source, value]) => ({ name: `host:${source}`, text: JSON.stringify(value, null, 2) }));
  return [...files, ...packs, ...remote, ...host];
}

/**
 * An example of `request`, with the playground's packs, policy and ambient packs from its configuration; its own packs,
 * such as the complete example's, over them. Its supporting files show its own packs and the configured ones it names.
 */
export function example(id: string, name: string, request: Request, shows: readonly string[] = []): Example {
  const shown = Object.fromEntries(Object.entries(configured.packs).filter(([pack]) => shows.includes(pack)));
  return {
    id,
    name,
    request: { ...configured, ...request, packs: { ...configured.packs, ...request.packs } },
    files: supportingFiles({ ...request, packs: { ...shown, ...request.packs } }),
  };
}

const NOW = "2026-10-29T09:00:00Z";

/** The website's book club, as its landing page shows it: the document under the name the page gives it. */
function bookClub(): Request {
  const { "hero.comp.md": text = "", ...beside } = filesIn(bundled.club, SITE_CONTENT);
  return { path: "club.comp.md", files: { ...beside, "club.comp.md": text }, now: NOW };
}

/** The menu, from the syntax to the diagnostics, each document showing one side of CompMD. */
export const EXAMPLES: Example[] = [
  example("tour", "Learn CompMD: a tutorial in fifteen lessons", { path: "tour.comp.md", files: own("tour"), now: NOW }),
  example("book-club", "Components in files: the website's book club", bookClub()),
  example("definitions", "Definitions and slots", { path: "definitions.comp.md", files: own("definitions"), now: NOW }),
  example("changelog", "Expressions: a changelog (12 releases, 128 changes)", { path: "changelog.comp.md", files: filesIn(bundled.changelog, CHANGELOG), now: "2026-10-22T09:00:00Z" }),
  example("dashboard", "Data: a sales dashboard", { path: "dashboard.comp.md", files: own("dashboard"), now: NOW }, [CHARTS_PACK]),
  example("inputs", "Inputs: plan a stay", { path: "planner.comp.md", files: own("inputs"), now: NOW }),
  example("kyoto", "Layout: Kyoto in four days", { path: "kyoto.comp.md", files: own("kyoto"), now: NOW }),
  example("basics", "The basics: tabs, steps, sections that fold", { path: "basics.comp.md", files: own("basics"), now: NOW }),
  example("complete", "Components in JSX and from packs: the spec's complete example", completeExample()),
  example("diagrams", "Packs: diagrams from a built module", { path: "diagrams.comp.md", files: own("diagrams"), now: NOW }, [DIAGRAMS_PACK]),
  // Its pack isn't the playground's: it comes from npm, which the playground's configuration names.
  example("npm", "Packs from npm: Mermaid diagrams", { path: "npm.comp.md", files: own("npm"), now: NOW }),
  // Its data is npm's registry's, an origin the playground isn't configured for: the reader is asked first.
  example("remote", "Data from the web: asked first", { path: "remote.comp.md", files: own("remote"), now: NOW }),
  example("diagnostics", "Diagnostics and their fixes", { path: "diagnostics.comp.md", files: own("diagnostics"), now: NOW }),
  example("notes", "A long document: field notes (52 KB, 20 charts)", { path: "notes.comp.md", files: filesIn(bundled.notes, NOTES), now: "2026-10-23T09:00:00Z" }, [CHARTS_PACK]),
];

/** The guides, by their folders in `guides/`. */
const BOOKS: Record<string, string> = { authors: "Author's Guide", developers: "Developer's Guide" };

/**
 * The guides' examples' documents, each by its book's and its example's folders (`guides/developers/quick-start`), with
 * the files it reads in its folder.
 */
const GUIDES = "../../../guides/";
/** The time the guides' tests process their documents at, so a chapter's dates read as it says. */
const GUIDES_NOW = "2026-10-31T09:00:00Z";
const guideExamples: Example[] = Object.entries(bundled.guides ?? {}).map(([path, text]) => {
  const [book = "", , folder = "", file = ""] = path.slice(GUIDES.length).split("/");
  const title = folder.replaceAll("-", " ");
  const read = filesIn(bundled.guideFiles, `${GUIDES}${book}/examples/${folder}/`);
  return example(`guides/${book}/${folder}`, `${BOOKS[book] ?? book}: ${title}`, { path: file, files: { ...read, [file]: text }, now: GUIDES_NOW });
});
EXAMPLES.push(...guideExamples);

/** The example of `menu` (the playground's own by default) that `?doc=` names, or the first. */
export function exampleIndex(id: string | null, menu: readonly Example[] = EXAMPLES): number {
  return Math.max(0, menu.findIndex((example) => example.id === id));
}

/** The text of an example's document. */
export const textOf = ({ request }: Example): string => request.files?.[request.path] ?? "";
