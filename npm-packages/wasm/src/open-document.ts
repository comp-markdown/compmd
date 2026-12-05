// A document kept open for an editor: processed once, then each edit processes only the blocks it touches and gives
// what changed, as JSON text for a host that passes it on, or applied to the expanded tree it keeps.

import type { ExpandedInput, ExpandedRoot, Origin, Splice } from "@compmd/render";
import { Document as Kept } from "../pkg/compmd_wasm.js";
import { objectFieldJson } from "./object-field-json.ts";
import { readerJson } from "./reader-json.ts";
import type { CacheKey, Changes, ChangesJson, Diagnostic, EvaluationResult, FetchedData, HostComponent, KeyRename, MissingResources, PathReferences, PendingResources, PositionalHint, ProcessOptions, Request } from "./index.ts";

/**
 * What holds nodes or has an origin: a node, a named slot, a template slot's instance. Only these fields are walked,
 * never a param's or an instance's `value`, which is the document's data and may have an `origin` of its own (a
 * flight's, audit B1).
 */
interface Holder {
  origin?: Origin;
  children?: Holder[];
  instances?: Holder[];
  slots?: Holder[];
  fallback?: Holder[];
  document?: { children: Holder[] };
}

/** Moves the origin of every node under `holders` by `lines` and `offset`: their slots', fallbacks' and examples' too. */
function move(holders: readonly Holder[], lines: number, offset: number): void {
  for (const holder of holders) {
    if (holder.origin) {
      for (const point of [holder.origin.start, holder.origin.end]) {
        point.line += lines;
        if (point.offset !== undefined) point.offset += offset;
      }
    }
    for (const held of [holder.children, holder.instances, holder.slots, holder.fallback, holder.document?.children]) {
      if (held) move(held, lines, offset);
    }
  }
}

/**
 * A document kept open, as {@link OpenDocument} is, for a host that passes each change on to where it renders without
 * reading it, such as an editor's worker to the page's frame: each splice comes as JSON text, which is posted in one
 * piece and parsed once, by the renderer (`@compmd/render`'s `splice`). It keeps no tree.
 *
 * @example
 * // in the worker
 * const document = new OpenDocumentJson({ ...request, origins: true });
 * postMessage(document.changes());                   // the whole tree, as one splice
 * postMessage(document.edit(start, end, inserted));  // { splice, diagnostics, components? }
 *
 * @throws Error when the request isn't valid, as `process` does.
 */
export class OpenDocumentJson {
  readonly #kept: Kept;

  /**
   * `options.componentReader` analyses its components (W104), at each edit too; `options.objectField` gives the host's
   * objects (spec §8.6), read again at each edit and reload.
   */
  constructor(request: Request, { componentReader, objectField }: ProcessOptions = {}) {
    this.#kept = new Kept(JSON.stringify(request), readerJson(componentReader), objectFieldJson(objectField));
  }

  /** What the last change gave; after opening, the whole tree as one splice, and every component. */
  changes(): ChangesJson {
    const components = this.#kept.components();
    return {
      splice: this.#kept.splice(),
      diagnostics: JSON.parse(this.#kept.diagnostics()) as Diagnostic[],
      inputs: JSON.parse(this.#kept.inputs()) as Record<string, ExpandedInput>,
      ...(components === undefined ? {} : { components: JSON.parse(components) as HostComponent[] }),
    };
  }

  /** The text's UTF-16 `start..end` became `text`, as {@link OpenDocument.edit}. */
  edit(start: number, end: number, text: string): ChangesJson {
    this.#kept.edit(start, end, text);
    return this.changes();
  }

  /** What is at UTF-16 position `offset`, as {@link OpenDocument.hintAt}. */
  hintAt(offset: number): PositionalHint | undefined {
    return (JSON.parse(this.#kept.hint(offset)) as PositionalHint | null) ?? undefined;
  }

  /** `expression`'s value in the document's scope, as {@link OpenDocument.evaluate}. */
  evaluate(expression: string): EvaluationResult {
    return JSON.parse(this.#kept.evaluate(expression)) as EvaluationResult;
  }

  /** Every place the document reads `path`, as {@link OpenDocument.pathReferences}. */
  pathReferences(path: string): PathReferences {
    return JSON.parse(this.#kept.pathReferences(path)) as PathReferences;
  }

  /** The edits that rename `path`'s key to `key`, as {@link OpenDocument.renameKey}. */
  renameKey(path: string, key: string): KeyRename {
    return JSON.parse(this.#kept.renameKey(path, key)) as KeyRename;
  }

  /** What a render needs now that the request didn't hold, as {@link OpenDocument.sources}. */
  sources(): MissingResources {
    return JSON.parse(this.#kept.sources()) as MissingResources;
  }

  /** Each data import's cache key for the inputs as they are now, as {@link OpenDocument.cacheKeys}. */
  cacheKeys(): CacheKey[] {
    return JSON.parse(this.#kept.cacheKeys()) as CacheKey[];
  }

  /** What the last render treated as pending, as {@link OpenDocument.pending}. */
  pending(): PendingResources {
    return JSON.parse(this.#kept.pending()) as PendingResources;
  }

  /** Loads and expands again with the data the host fetched, as {@link OpenDocument.reload}. */
  reload(fetched: FetchedData): ChangesJson {
    this.#kept.reload(JSON.stringify(fetched));
    return this.changes();
  }

  /** Releases the module's memory for the document. */
  free(): void {
    this.#kept.free();
  }
}

/**
 * A document kept open for an editor. It is processed once; each edit then processes only the blocks it touches, and
 * gives what changed. It keeps the expanded tree by applying each change. The module must be loaded first, with
 * `init` or `initSync`; {@link OpenDocument.free} releases it.
 *
 * Positions are the editor's, in UTF-16 units: `textarea.selectionStart`, CodeMirror's `from` and `to`. Give it the
 * editor's text (`textarea.value`, `state.doc.toString()`), not the file it was read from, so both count the same text.
 *
 * The tree it gives is updated in place by later changes: only the top-level array is new each time. A page renders
 * each change's splice (`page.splice`), or the whole tree.
 *
 * @example
 * const document = new OpenDocument({ path: "notes.comp.md", files: { "notes.comp.md": text }, now, origins: true });
 * page.render(document.expanded);
 * // The user selected `world` and typed `there`.
 * page.splice([document.edit(6, 11, "there").splice]);
 *
 * @throws Error when the request isn't valid, as `process` does.
 */
export class OpenDocument {
  readonly #json: OpenDocumentJson;
  readonly #origins: boolean;
  #expanded: ExpandedRoot = { type: "root", children: [] };
  #diagnostics: Diagnostic[] = [];
  #components: HostComponent[] = [];

  /** `options` as {@link OpenDocumentJson}'s: the component reader and the host's objects. */
  constructor(request: Request, options: ProcessOptions = {}) {
    this.#json = new OpenDocumentJson(request, options);
    this.#origins = request.origins ?? false;
    this.#apply(this.#json.changes());
  }

  /** The expanded tree. */
  get expanded(): ExpandedRoot {
    return this.#expanded;
  }

  /** The diagnostics of every stage, in stage order. */
  get diagnostics(): readonly Diagnostic[] {
    return this.#diagnostics;
  }

  /** The host-language components the document uses, in any branch, with their code. */
  get components(): readonly HostComponent[] {
    return this.#components;
  }

  /** The text's UTF-16 `start..end` became `text`; one edit per change, each in the text the one before left. */
  edit(start: number, end: number, text: string): Changes {
    return this.#apply(this.#json.edit(start, end, text));
  }

  /**
   * What is at UTF-16 position `offset` (as `edit` takes it) of the text as the last change left it, and what it
   * takes: a component's name, a param's key or value, a slot, a path, a function, a frontmatter key; with what may be
   * written there and the diagnostics there. `undefined` where there is nothing to say, such as in plain prose.
   *
   * @example
   * const hint = document.hintAt(textarea.selectionStart);
   * if (hint?.subject?.kind === "param") show(hint.subject.param.takes.description, hint.completions);
   */
  hintAt(offset: number): PositionalHint | undefined {
    return this.#json.hintAt(offset);
  }

  /**
   * Evaluates `expression`, a CEL expression of the profile without its parentheses (spec §8.2), in the scope the
   * document's body sees at its top level, as the last change left it: `md.doc`, `md.data`, `md.input` with the
   * inputs' values the render used, `md.version`, `md.lang`, `md.tz`, and the `md.` functions at the render's time. It
   * is checked against the document's types, as an expression in the document is, and evaluated within the same work
   * budget. Nothing of the document changes: for a developer's console.
   *
   * @returns `{value}`, as JSON gives it; or `{error}`, F024 with its message and its line and column in `expression`
   * (a syntax error, an unknown name with the nearest known one, an evaluation error).
   *
   * @example
   * const result = document.evaluate("md.data.sales.filter(s, s.region == md.input.region).size()");
   * if ("error" in result) show(result.error.message, result.error.range.start.column);
   * else show(result.value);
   */
  evaluate(expression: string): EvaluationResult {
    return this.#json.evaluate(expression);
  }

  /**
   * Every place the text as the last change left it reads the metadata path `path` (`md.doc.due_date`, and any `md.*`
   * path: `md.input.week`, `md.data.sales`), in UTF-16 positions: each read of its key in every expression the
   * document writes (a param's `(…)`, an interpolation's `{{…}}`), by dot, in `has(…)` or by a string literal index;
   * and what may read it that can't be renamed, an index computed when it runs (`md.doc[name]`). Text that only
   * looks like one, in a code block, in prose or inside a CEL string, isn't one.
   *
   * @throws Error for a `path` that isn't `md` and two names or more.
   *
   * @example
   * const { reads } = document.pathReferences("md.doc.due_date");
   * for (const { start, end } of reads) highlight(start, end);
   */
  pathReferences(path: string): PathReferences {
    return this.#json.pathReferences(path);
  }

  /**
   * The edits that rename the key of the metadata path `path` to `key` wherever the document reads it, as
   * {@link pathReferences} finds them: each over the key's name only, so `md.doc.due_date` becomes `md.doc.due`; and
   * what may read it that they can't rename, for the host to report. The frontmatter's own key isn't edited: it is
   * the host's, or the writer's.
   *
   * @throws Error for a `path` as {@link pathReferences}, or a `key` an expression can't select by dot (`due date`).
   *
   * @example
   * const { edits, unrewritable } = document.renameKey("md.doc.due_date", "due");
   * for (const { start, end, text } of edits.toReversed()) source = source.slice(0, start) + text + source.slice(end);
   */
  renameKey(path: string, key: string): KeyRename {
    return this.#json.renameKey(path, key);
  }

  /**
   * The remote and `host:` sources a render needs now, and the packs the request has no release of. After an edit to
   * the frontmatter, a host that fetches ahead fetches what it hasn't yet and calls {@link reload}; a pack it gets
   * needs the document opened again with it.
   */
  sources(): MissingResources {
    return this.#json.sources();
  }

  /**
   * Each data import's cache key for the inputs as they are now, as `ProcessOutput.cacheKeys`: its final URL or path,
   * which a host keeps its fetched copies by. Computed when asked, not with each change.
   *
   * @example
   * const cached = new Map(document.cacheKeys().map(({ as, key }) => [as, cache.get(key)]));
   */
  cacheKeys(): CacheKey[] {
    return this.#json.cacheKeys();
  }

  /**
   * What the last render treated as pending, of what the request (packs) and the last reload (data) said is: for a
   * host's "loading 1 pack".
   */
  pending(): PendingResources {
    return this.#json.pending();
  }

  /** Loads and expands again with the data the host fetched, in place of what it was given before. */
  reload(fetched: FetchedData): Changes {
    return this.#apply(this.#json.reload(fetched));
  }

  /** Releases the module's memory for the document. */
  free(): void {
    this.#json.free();
  }

  #apply({ splice: json, diagnostics, components }: ChangesJson): Changes {
    const splice = JSON.parse(json) as Splice;
    const { from, to, nodes, lines, offset } = splice;
    const children = this.#expanded.children;
    const after = children.slice(to);
    if (this.#origins && (lines !== 0 || offset !== 0)) move(after, lines, offset);
    this.#expanded = {
      type: "root",
      children: children.slice(0, from).concat(nodes, after),
      ...(splice.inputs ? { inputs: splice.inputs } : {}),
    };
    this.#diagnostics = diagnostics;
    if (components) this.#components = components;
    return { splice, diagnostics, ...(components ? { components } : {}) };
  }
}
