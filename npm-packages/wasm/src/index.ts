// The CompMD processor as WebAssembly, typed: stages 1 to 4b of a document in one call, or a document kept open for an
// editor, which takes edits and keeps its expanded tree.

import type { ExpandedInput, ExpandedRoot, Splice } from "@compmd/render";
import {
  components as componentsJson,
  frontmatter as frontmatterJson,
  functions as functionsJson,
  newestMatching as newestMatchingOf,
  plain,
  process as processJson,
  sources as sourcesJson,
} from "../pkg/compmd_wasm.js";
import type { ParseRoot, Signature } from "./parse-tree.ts";
import { objectFieldJson } from "./object-field-json.ts";
import { readerJson } from "./reader-json.ts";

export { default as init, initSync } from "../pkg/compmd_wasm.js";
/**
 * The release of the tzdb the processor carries, such as `"2026f"` (spec §8.2): a pure expression's named time zones
 * (`t.getHours("Europe/Istanbul")`) come from it, the same on every host, and a render reads it as `md.tzdb`. Beside
 * {@link SPEC_VERSION}, what a pure expression's result depends on. Call it once the module is initialized.
 */
export { tzdbVersion } from "../pkg/compmd_wasm.js";
export { OpenDocument, OpenDocumentJson } from "./open-document.ts";
export { PureExpression, PureExpressionError, type PureObjects, type TypeName } from "./pure-expression.ts";
export type * from "./parse-tree.ts";
export type { ComponentExample, ExpandedInput, ExpandedRoot, Splice, TextEdit } from "@compmd/render";

/**
 * The version of the CompMD specification this processor implements (spec §1), the crate's `compmd::SPEC_VERSION`: a
 * draft, `1.0-draft.N`, until the spec's version 1 is released. The spec is versioned on its own, apart from this
 * package.
 */
export const SPEC_VERSION = "1.0-draft.28";

/** A document to process, with everything it needs. Only `path` and `now` are required. */
export interface Request {
  /**
   * The processed document's path in `files`: `/`-separated names from the root folder, `posts/harbour.comp.md`, none
   * of them empty, `.` or `..`, with no `\`, `:` or NUL. At any other path the document is still processed, but each
   * relative path it writes is F026.
   */
  path: string;
  /** The files of the document's root folder by their `/`-separated paths: the processed document, what it imports, its data. */
  files?: Record<string, string>;
  /** Whether the document is opened as plain Markdown, a `.md` file: CompMD only when its frontmatter has an `md` key, otherwise CommonMark and GFM (spec §2). */
  plainMarkdown?: boolean;
  /** The registry's packs by name, each with its releases. */
  packs?: Record<string, PackRelease[]>;
  /** Packs every document imports, at the lowest priority (spec §6.3). */
  ambient?: string[];
  /** Whether to report each use of a name from an ambient pack (W113). */
  reportAmbient?: boolean;
  /** The host's policy for packs: those it lists with their trust, which a document may import, those it denies. */
  policy?: Policy;
  /**
   * The origins remote data may come from, such as `https://status.example.org`; or `"any"`, every origin, for a
   * host's own documents, such as a static site's or a blog's (spec §15). None by default.
   */
  allowedOrigins?: string[] | "any";
  /** Remote data fetched beforehand, by URL; {@link sources} lists the URLs a render needs. */
  remote?: Record<string, RemoteResponse>;
  /** The host's data, by source without `host:`; {@link sources} lists the sources a render needs. */
  host?: Record<string, unknown>;
  /**
   * The host's object types (spec §8.6), when it gives `host:` sources as objects, `{"$object": "Book", "id":
   * "book-17"}`, whose fields {@link ProcessOptions.objectField} reads.
   */
  types?: TypeDeclaration[];
  /**
   * The type of each `host:` source it gives as objects, by the source's name (after `host:`, up to any `?`): an
   * object type, or `list<T>` of one, `{ "current-book": "Book" }`. The document is checked with it, so a field the
   * type lacks, or `==` with anything but an object of its type, is F024 where it is written.
   */
  sources?: Record<string, string>;
  /** The render time, RFC 3339: what `md.now()` and `md.today()` give. */
  now: string;
  /** The processor's time zone, `md.tz` for a document without a `tz` key: an IANA name, or `UTC` (the default). */
  tz?: string;
  /** The values given for the document's inputs, by name. */
  inputs?: Record<string, unknown>;
  /**
   * The values given for each example's inputs (spec §7.8), by its number as its expanded root gives it, then by name:
   * what a reader set in an example, which the document's own inputs never are.
   */
  exampleInputs?: Record<number, Record<string, unknown>>;
  /** Whether expanded nodes carry their origins (spec §12.3), as a live preview needs. */
  origins?: boolean;
  /**
   * Whether the expanded tree has the examples of the document's own definitions, each where its definition is, as a
   * preview shows them (spec §7.3, §12.3).
   */
  definitionExamples?: boolean;
  /**
   * Whether the expanded root lists, in `componentExamples`, the examples of the components the document uses that
   * other documents define, as a list of the components shows them (spec §12.3). An edit of a document that lists them
   * expands it whole, so a tool asks only while it shows them.
   */
  componentExamples?: boolean;
  /**
   * `lenient` (the default), for previews and editors, or `strict`, for CI and publishing, in which any `F` diagnostic
   * fails processing (spec §10.1): {@link ProcessOutput.failed}. Both report the same diagnostics and make the same trees.
   */
  mode?: "lenient" | "strict";
  /**
   * What the host is still getting (spec §6.4, §8.6): packs by name, remote URLs and `host:` sources. A pending
   * pack's uses render their fallbacks marked as pending (`componentPending`), and pending data is its `fallback` or
   * `null`; neither is F026. Leave a source out once the host gives up on it, and it is F026, as any that can't be had.
   */
  pending?: Partial<PendingResources>;
}

/** Packs by name, remote URLs and `host:` sources (without `host:`) that are pending. */
export interface PendingResources {
  packs: string[];
  remote: string[];
  host: string[];
}

/** A release of a pack, with its files: `package.json`, the pack's document, and what it imports. */
export interface PackRelease {
  version: string;
  /** The integrity hash the registry publishes for it, `sha512-…`. */
  integrity?: string | null;
  /** Why its files can't be used, when the host found they don't match its integrity: an import of it is F035. */
  broken?: string | null;
  files: Record<string, string>;
}

/** What a remote URL gave. */
export interface RemoteResponse {
  text: string;
  /** The `Content-Type` header, which decides the format; without one, the URL's extension does. */
  contentType?: string | null;
}

/** A place in a document: 1-based line, 1-based column in code points. */
export interface Location {
  line: number;
  column: number;
}

export interface Range {
  start: Location;
  end?: Location;
}

/** A diagnostic (spec §10.5). */
export interface Diagnostic {
  code: string;
  severity: "error" | "warning";
  message: string;
  /** The document it is in, when it isn't the processed one. */
  file?: string;
  range: Range;
  /** Related places, innermost first. */
  related?: { file?: string; range: Range; message: string }[];
  stage: "parse" | "resolve" | "validate" | "load" | "evaluate";
  /** The edit that fixes it, when its message suggests one: the text at `range`, on one line, becomes `text`. */
  fix?: { range: Required<Range>; text: string };
}

/** What processing gave. */
export interface ProcessOutput {
  parse: ParseRoot;
  expanded: ExpandedRoot;
  /** The diagnostics of every stage, in stage order. */
  diagnostics: Diagnostic[];
  /** Whether processing failed: in `strict` mode, on any `F` diagnostic. The trees are there either way. */
  failed: boolean;
  /**
   * The processed document's data imports, in written order, each with the key a host keeps its cached copy of the
   * source by (spec §8.6): its final URL or path, the inputs filled in. An import whose origin isn't allowed has none.
   */
  cacheKeys: CacheKey[];
  /** What the render treated as pending, of what the request's `pending` names: for a host's "loading 1 pack". */
  pending: PendingResources;
}

/** A data import's cache key. */
export interface CacheKey {
  /** The import's name, `sales` for `md.data.sales`. */
  as: string;
  /** An `https:` URL, a `host:` source with `host:`, or a file's path in the root folder or in a pack (`@acme/kit@1.4.2/icons.json`). */
  key: string;
}

/** What a render needs that the request doesn't hold, each once, in the order it is written. */
export interface MissingResources {
  remote: string[];
  /** `host:` sources, without `host:`. */
  host: string[];
  /**
   * Remote URLs not fetched because their origin isn't in `allowedOrigins` (F028), for a host that asks the reader
   * about new origins first (spec §8.6): `loadData` in `@compmd/sandbox` takes them with `remote`.
   */
  disallowed: string[];
  /**
   * The packs the document and the packs it holds import that no release in `packs` matches (spec §6.4), for a host
   * that gets packs from a registry to fetch and add before it processes again; then the library packs those packs
   * name in `peerDependencies` that none matches. Packs the policy refuses aren't listed.
   */
  packs: NeededPack[];
}

/** A pack import, or a library a pack names, that the request has no release for. */
export interface NeededPack {
  /** The pack, `@kit/mermaid`. */
  pack: string;
  /** The version or range after the name, as written (`1`, `^1.4.2`, `1.4.2`); `*` when none is. For a library, its `peerDependencies` range. */
  range: string;
  /** The import's `integrity`, when it pins one with an exact version: the release's tarball must have this hash. */
  integrity?: string;
  /**
   * A library pack a pack names: the processor takes the newest release that matches every range asked for it, so a
   * host that fetches one fetches that version when the registry has it.
   */
  library?: true;
}

/** What a component takes, as a component reader found it in its source (spec §7.1, component analysis). */
export interface Props {
  /** Its props, by name as the binding passes them: camelCase, `children` for the default slot. */
  props: Prop[];
  /** Whether it also takes props it doesn't name (a `...rest` with no type), so any param fits. */
  rest: boolean;
}

/** A prop a component takes. */
export interface Prop {
  name: string;
  /** Its type, when the source states one a signature's type can be checked against. */
  type?: PropType;
  /** Whether the source lets it be left out: its type marks it optional, or it has a default. */
  optional?: boolean;
  /** Its default, when the source writes one as a literal. */
  default?: string | number | boolean;
}

/** A prop's type, where the source states one. */
export type PropType = { kind: "string" | "number" | "boolean" | "slot" } | { kind: "enum"; members: string[] };

/**
 * A component reader: what the component of `language` (`jsx`, `tsx`, `svelte`) whose source is `code` takes, or
 * `undefined` when it can't be read. `@compmd/processor/components` gives one, `readProps`.
 */
export type ComponentReader = (language: string, code: string) => Props | undefined;

/**
 * An object type a host declares (spec §8.6): its identifier, what expressions and `$object` write (`Book`), its
 * label, what people read, and its fields.
 */
export interface TypeDeclaration {
  id: string;
  label: string;
  fields: FieldDeclaration[];
}

/** A field of an object type as a host declares it. */
export interface FieldDeclaration {
  /** Its identifier, what expressions write: `due_date`. */
  id: string;
  /** What people read: `Due date`. */
  label: string;
  /** Its type: `string`, `number`, `boolean`, `date`, a grammar type, `list<T>`, `map<T>` or an object type, `?` for an optional one. */
  type: string;
  /** A description for editors and tools, in Markdown. */
  doc?: string;
  /** What it reads as when the record has no value for it. */
  default?: unknown;
}

/**
 * How the host gives an object's field (spec §8.6): its value as JSON gives it, `undefined` when the record has none,
 * and a throw when it can't read it, which is F024 with the error's message where the expression reads the field. It
 * is called while processing, the first time an expression reads the field, so it answers synchronously.
 */
export type ObjectField = (type: string, id: string, field: string) => unknown;

/** How {@link process} and an open document process a request, besides the request itself. */
export interface ProcessOptions {
  /**
   * Component analysis (spec §7.1): each host-language component with a signature fence is checked against what the
   * reader finds in its source, W104 where they disagree. Without one, no component is analysed.
   */
  componentReader?: ComponentReader;
  /**
   * The host's objects (spec §8.6): a `host:` source the request gives as `{"$object": "Book", "id": "book-17"}`, of
   * the request's `types`, has its fields read from it as expressions read them, once per processing.
   */
  objectField?: ObjectField;
}

/**
 * Runs stages 1 to 4b on `request`'s document. The module must be loaded first, with {@link init} or
 * {@link initSync}.
 *
 * @example
 * import { readProps } from "@compmd/processor/components";
 * const { diagnostics } = process(request, { componentReader: readProps }); // W104 where a component and its signature disagree
 *
 * @throws Error when the request isn't valid (such as a `now` that isn't RFC 3339), `path` isn't one of its files, or
 * its object types are refused.
 */
export function process(request: Request, { componentReader, objectField }: ProcessOptions = {}): ProcessOutput {
  return JSON.parse(processJson(JSON.stringify(request), readerJson(componentReader), objectFieldJson(objectField))) as ProcessOutput;
}

/**
 * The remote and `host:` sources a render of `request`'s document needs, for the host to fetch and pass in
 * `remote` and `host` before it calls {@link process}; and the packs it imports that `packs` has no matching release
 * of, for a host that gets them from a registry. The processor fetches nothing.
 *
 * @example
 * const { remote, host, packs } = sources(request);
 * // packs: [{ pack: "@kit/mermaid", range: "1" }], when the document imports `@kit/mermaid@1` and the request has none
 *
 * @throws Error as {@link process} does.
 */
export function sources(request: Request): MissingResources {
  return JSON.parse(sourcesJson(JSON.stringify(request))) as MissingResources;
}

/**
 * The newest of `versions` that `range` takes, as the processor reads the version or range after a pack's name in an
 * import (spec §6.1): `1.4.2` is exactly that version, `1` and `^1.4` are ranges, `*` is any. `undefined` when none
 * matches. A host that fetches the packs {@link sources} lists picks a version with this, so the processor takes the
 * release it is given. Versions that aren't semver are skipped.
 *
 * @example
 * newestMatching("1", ["1.0.0", "1.3.0", "2.0.0"]); // "1.3.0"
 */
export function newestMatching(range: string, versions: string[]): string | undefined {
  return newestMatchingOf(range, versions);
}

/** What a change gave. */
export interface Changes {
  /** What it did to the expanded tree, with the root's inputs and, for an edit, the edit in code points. */
  splice: Splice;
  /** Every diagnostic of the document, in stage order. */
  diagnostics: Diagnostic[];
  /** The host-language components, when the change changed them (and after opening). */
  components?: HostComponent[];
}

/** What a change gave, with the splice as JSON text, as {@link OpenDocumentJson} gives it. */
export interface ChangesJson extends Omit<Changes, "splice"> {
  /** The {@link Splice}, as JSON text. */
  splice: string;
  /** The document's inputs after it, by name, as the splice holds them too, for a host that doesn't read the splice. */
  inputs: Record<string, ExpandedInput>;
}

/** What a document's frontmatter gives its render (spec §2.1, §8.6, §8.7). */
export interface Frontmatter {
  /** The author's own fields, what `md.doc` holds. */
  doc: Record<string, unknown>;
  /** The settings under `md` other than data and inputs. */
  settings: {
    version?: string;
    lang?: string;
    tz?: string;
    /** Each component import, with the names it takes (`badge as tag` when renamed), or `*`. */
    import?: { from: string; names: string[] }[];
  };
  /** Each data import, in written order, with what was loaded: `null` when it failed, which a diagnostic says. */
  data: { name: string; from: string; schema?: [string, unknown][]; fallback?: string; value: unknown }[];
  /** The inputs, by name, with the values the render used. */
  inputs: Record<string, ExpandedInput>;
}

/**
 * What the frontmatter of `request`'s document gives its render: its fields, its settings, each data import with what
 * was loaded, its inputs.
 *
 * @throws Error as {@link process} does.
 */
export function frontmatterOf(request: Request): Frontmatter {
  return JSON.parse(frontmatterJson(JSON.stringify(request))) as Frontmatter;
}

/** The components a document can name (spec §6.3), and the names it uses that stand for none. */
export interface Components {
  /**
   * The components by the file that defines them: the document first (without `file`), then the files it imports in
   * written order, then the packs the processor provides (`provided`).
   */
  groups: { file?: string; provided: boolean; components: ListedComponent[] }[];
  /** The names the document uses that stand for no one component: unknown (F002), ambiguous (F023) or from an import that failed. */
  unknown: { name: string; uses: Required<Range>[] }[];
}

/** A component a document can name. */
export interface ListedComponent {
  /** The name the document gives it. */
  name: string;
  /** Its name in the file that defines it, when an import renames it. */
  definedAs?: string;
  /** What implements it: `compmd`, `processor`, or the host language as written (`jsx`, `svelte`, …). */
  kind: string;
  /** Absent for a host-language component without one, whose params go unchecked. */
  signature?: Signature;
  /** Where the document defines it, its definition fence; absent for one another file defines. */
  defined?: Required<Range>;
  /** Where the document invokes it, each the range of the name. */
  uses: Required<Range>[];
}

/**
 * The components `request`'s document can name, grouped by the file that defines them, each with where the document
 * uses it.
 *
 * @throws Error as {@link process} does.
 */
export function componentsOf(request: Request): Components {
  return JSON.parse(componentsJson(JSON.stringify(request))) as Components;
}

/**
 * What is at a place in an open document's text, and what it takes: the processor's positional hint. Ranges are in
 * lines and code point columns, as diagnostics' are.
 */
export interface PositionalHint {
  /** The text the hint is about: a name, a key, a value. A completion replaces it; empty where nothing is written yet. */
  range: Required<Range>;
  /** What the text is; absent where only a diagnostic has something to say. */
  subject?: HintSubject;
  /** What may be written at `range`, each replacing it. */
  completions: Completion[];
  /** The diagnostics whose range holds the place. */
  diagnostics: Diagnostic[];
}

/** What the text at a place is. */
export type HintSubject =
  | { kind: "component"; name: string; component?: ComponentHint }
  /** A fenced code block's language, empty where none is written yet, with the code renderer it selects, if any. */
  | { kind: "language"; language: string; renderer?: string; component?: ComponentHint }
  | { kind: "params"; component: string; params: ParameterHint[] }
  | { kind: "param"; component: string; param: ParameterHint; value?: string }
  | { kind: "slot"; component: string; slot: string; slots: NonNullable<Signature["slots"]> }
  | { kind: "path"; path: string; name: NameHint }
  /** A called function: `md.currency`, an import's `qrCode.wifiEscape`, with where its fence is, for a defined or `md.` one. */
  | { kind: "function"; name: string; function?: ExpressionFunction; definition?: DefinitionSite }
  /** An operator or a literal in an expression. */
  | { kind: "syntax"; syntax: ExpressionSyntax }
  | { kind: "frontmatter"; path: string[]; about?: string }
  | { kind: "type"; name: string; takes?: KindHint };

/** Where something is defined. */
export interface DefinitionSite {
  /** The file, as diagnostics name it (a path in the root, a pack's place); absent for the processed document. */
  file?: string;
  /** Where in it; absent for the file as a whole. */
  range?: Required<Range>;
}

/** A component a name stands for. */
export interface ComponentHint {
  definedAs?: string;
  /** `compmd`, `processor`, or the host language as written. */
  kind: string;
  signature?: Signature;
  /** The file that defines it; absent for the processed document. */
  file?: string;
  /** Whether the processor provides it: `@compmd/core` or an ambient pack. */
  provided: boolean;
  /** Where in that file it is defined. */
  defined?: Required<Range>;
}

/** A param: what it is and what it takes. */
export interface ParameterHint {
  name: string;
  origin: "declared" | "common" | "attribute";
  takes: KindHint;
  required: boolean;
  default?: string;
  doc?: string;
  /** Whether it may carry a breakpoint, `md:gap=l`. */
  breakpoints: boolean;
  /** What it takes when it is a `file` param: the media types and extensions of its `accept`, empty for any file. */
  file?: { accept: string[] };
}

/** What a value may be, and how a message says it. */
export interface KindHint {
  /** The words it takes; for a bound input, the inputs it can bind. */
  tokens: string[];
  forms: string[];
  examples: string[];
  upTo: number;
  flag: boolean;
  quoted: boolean;
  /** What it takes, as F009 says it. */
  description: string;
}

/** What a step of a path names. */
export interface NameHint {
  name: string;
  /** Its type, as CEL writes it; absent for a name nothing has. */
  type?: string;
  about?: string;
  /** The fields of a record, or of a list's records, each `name: type`. */
  fields?: string[];
}

/** What may be written at a hint's range. */
export interface Completion {
  label: string;
  text: string;
  detail?: string;
  /** What its signature says of it, Markdown: a component's `doc` (spec §7.3). */
  doc?: string;
  /** The function it calls, when it is one. */
  function?: ExpressionFunction;
}

/** A function an expression can call (spec §8.2), or one a function fence defines (spec §7.9). */
export interface ExpressionFunction {
  /** How it is called: `md.currency`, `size`, `contains` (a method, `s.contains(…)`), `map` (a macro), `qrCode.wifiEscape`. */
  name: string;
  /** Where it comes from: CompMD's `md.` functions, CEL's functions and methods, a macro, or a function fence. */
  kind: "md" | "cel" | "macro" | "defined";
  /** Each way to call it. */
  signatures: FunctionSignature[];
  /** What it gives, in one line. */
  description: string;
  /** Calls of it, and what each gives at a render at 2026-10-21T10:00:00Z, in UTC, in English. */
  examples: FunctionExample[];
  /** The spec's section that defines it: `8.2`. */
  section: string;
}

/** An operator, or a form of literal, an expression is written with (spec §8.2). */
export interface ExpressionSyntax {
  /** What names it: the operator as written (`in`, `&&`, `?:`, `.?`), `negate` for the prefix `-`, or the literal's kind (`string`, `uint`). */
  id: string;
  kind: "operator" | "literal";
  /** How it is written: `a in b`; a literal's forms, `"text"` and `'text'`. */
  written: string[];
  /** What it does, in one line. */
  description: string;
  /** What it takes and gives, each as `int + int → int`. */
  types: string[];
  /** Expressions written with it, and what each gives. */
  examples: FunctionExample[];
  /** What a completion inserts for it. */
  inserted: string;
  /** The spec's section that defines it: `8.2`. */
  section: string;
}

/** One way to call a function. */
export interface FunctionSignature {
  /** The type of the value it is called on, for a method: `string`, `list(string)`; absent for a function. */
  receiver?: string;
  /** Its params, in order, each with its name and its type as CEL writes it. */
  params: { name: string; type: string }[];
  /** The type it gives: `string`, or `dyn` where it depends on what it is given. */
  result: string;
  /** The signature as an editor shows it: `string.indexOf(substring: string, start: int) → int`. */
  written: string;
}

/** A call of a function, and what it gives. */
export interface FunctionExample {
  expression: string;
  /** The variables it reads, by name (`price`, `md.doc`), with their values; absent when it reads none. */
  given?: Record<string, unknown>;
  /** What it gives: a date or a timestamp as the string it is written as. */
  result: unknown;
}

/**
 * The functions an expression can call (spec §8.2): the `md.` functions, then CEL's, then the macros, each with its
 * signatures, description and examples, for an editor's completion and hover. The module must be loaded first.
 *
 * @example
 * functions().find((f) => f.name === "md.currency")?.signatures[0].written;
 * // "md.currency(n: number, code: string) → string"
 */
export function functions(): ExpressionFunction[] {
  return JSON.parse(functionsJson()) as ExpressionFunction[];
}

/**
 * What a plain CommonMark and GFM renderer shows of `text` (spec §14), as HTML: CompMD's syntax as text, raw HTML
 * escaped. The module must be loaded first.
 */
export function plainHtml(text: string): string {
  return plain(text);
}

/**
 * A host-language component the document uses, with its code, for a renderer that runs it (spec §7.4): the tree names
 * a component but doesn't hold its code. Used is invoked, or drawing a code block, in any branch whatever the inputs,
 * or in a definition it uses; one the documents could name but the document never uses, such as most of an ambient
 * pack's, isn't listed. A name two documents give different components is the processed document's, or else the first
 * loaded.
 */
export interface HostComponent {
  /** The name its nodes have in the expanded tree. */
  name: string;
  /**
   * Its language; absent for a component the host implements (spec §7.1), a signature fence alone in an ambient pack,
   * which has no code: a host in host mode runs it with its `trusted` mount of that name, at the trusted level only.
   */
  language?: "jsx" | "tsx" | "svelte" | "js" | "ts";
  /** The fence's `runtime=`; absent for the binding's default. */
  runtime?: string;
  /**
   * A fence's content, or a component file's text; empty for a built module, which loads from `module`, and for a
   * component the host implements.
   */
  code: string;
  /** For a built module, a `.js` file in a pack (spec §6.4): where it is, for the renderer to load from the pack's files. */
  module?: { pack: string; version: string; path: string; integrity?: string };
  /**
   * For a source component file in a pack (`.jsx`, `.tsx`, `.svelte`, `.ts`): where it is, by which a host that
   * compiled it ahead (spec §6.4) gives the compiled module; `code` is compiled otherwise.
   */
  place?: { pack: string; version: string; path: string };
  /** How far its code is trusted: its pack's level in the request's `policy` (spec §15). */
  trust: Trust;
  /**
   * The pack it comes from; absent for a document's own. A permissive pack's code runs in that pack's frames only, so
   * the network and `host` one pack is given reach no other code (spec §15).
   */
  pack?: string;
  /**
   * For a component of a pack, the library packs its pack names in `peerDependencies`, by the name its code imports,
   * each with the module chosen for the document; absent when there are none.
   */
  libraries?: Record<string, LibraryModule>;
  /** `fallback` when its signature says each use prints its fallback (spec §7.3, §14); absent when it prints as drawn. */
  print?: "fallback";
  /**
   * For a component of an example (spec §7.8), the example's number, as its expanded root gives it; absent for the
   * document's own. A renderer finds an example's components among those of its number (`examples`).
   */
  example?: number;
}

/** A library pack's module chosen for a document, and the libraries it imports in turn, by name. */
export interface LibraryModule {
  pack: string;
  version: string;
  /** The module's path in the library pack, as its `compmd` field names it. */
  path: string;
  libraries?: Record<string, LibraryModule>;
}

/** How far a pack's code is trusted (spec §15); a permissive pack's components get `host` when `host` is true. */
export type Trust = { level: "strict" } | { level: "permissive"; network: string[]; host: boolean } | { level: "trusted" };

/** The host's policy for packs (spec §6.4, §15). Every key is optional: the default allows any pack, in the strict sandbox. */
export interface Policy {
  /** The packs the host lists, each with its trust level; any other is strict. `network` defaults to none, `host` to false. */
  packs?: Record<string, { level: "strict" } | { level: "permissive"; network?: string[]; host?: boolean } | { level: "trusted" }>;
  /** `listed`: a document may import only the packs listed here and the ambient ones (F026 otherwise). */
  imports?: "any" | "listed";
  /** Packs the host denies, as its own policy: all versions, or those in the semver range `version` (F026, with `reason`). */
  deny?: { pack: string; version?: string; reason: string }[];
  /** Packs the host left out, such as those larger than it serves, each with why (F026). */
  refused?: Record<string, string>;
  /**
   * The runtimes the host runs (spec §7.6), by npm name and version, such as `{ name: "svelte", version: "5.57.2" }`:
   * a component on another is W102, and a pack's `peerDependencies` on them are checked (W121). Absent: every runtime
   * of the spec's bindings, unchecked.
   */
  runtimes?: Library[];
  /** The libraries the host offers component code (spec §6.3), checked against a pack's `peerDependencies` (W121). */
  libraries?: Library[];
  /**
   * The URL schemes the host names as its own (spec §15), without their `:`, such as `app`: a `file` or `url` param
   * takes them (spec §7.3; F009 otherwise). Give the renderer the same list as `ownSchemes`.
   */
  schemes?: string[];
}

/** A runtime or library the host provides component code: its npm name and the version it has. */
export interface Library {
  name: string;
  version: string;
}

/** An expression's value in a document's scope ({@link OpenDocument.evaluate}), or its F024. */
export type EvaluationResult = { value: unknown } | { error: Diagnostic };

/** Where a key is read, in UTF-16 positions of the text, as {@link OpenDocument.edit} takes them: the first unit and the one after the last. */
export interface KeyRead {
  start: number;
  end: number;
}

/** Every place an open document reads a metadata path ({@link OpenDocument.pathReferences}). */
export interface PathReferences {
  /** Each read of the key, where its name is written: `due_date` in `md.doc.due_date`, in `has(…)`, or in `md.doc["due_date"]`. */
  reads: KeyRead[];
  /** What may read the key and no edit can rename: an index computed when it runs (`md.doc[name]`), at its `[`, and a string literal with escapes. */
  unrewritable: KeyRead[];
}

/** The edits that rename a metadata path's key ({@link OpenDocument.renameKey}), and what they can't rename. */
export interface KeyRename {
  /** Each over a read's name only, in written order: apply them from the last, or all at once. */
  edits: { start: number; end: number; text: string }[];
  /** As {@link PathReferences.unrewritable}, left as they are for the host to report. */
  unrewritable: KeyRead[];
}

/** Data the host fetched for {@link OpenDocument.reload}, as a request gives it, and what of it is still pending. */
export interface FetchedData {
  remote?: Record<string, RemoteResponse>;
  host?: Record<string, unknown>;
  pending?: Partial<Omit<PendingResources, "packs">>;
}

