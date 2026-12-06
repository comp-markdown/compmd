// The editor's loop: each input in the text area becomes an edit, the worker processes it, and the page's sandbox
// applies the splices it gave, which the editor passes on unread. An input component's `set` on the page, or the inputs
// panel, opens the document again with the new value, and so does remote data the reader allowed and the page fetched.
// It times each change from its first key press to the page painted.

import type { Diagnostic, ExpandedInput, PositionalHint, Request } from "@compmd/processor";
import { codePointOffset, type Change } from "@compmd/render";
import { loadData, type ConfiguredOrigins, type View } from "@compmd/sandbox";
import type { DevtoolsDocument } from "./document.ts";
import { changeOf, editOf, fixOf, type Selection } from "./edit.ts";
import { Session, type CaretHint, type SessionPort, type Update } from "./session.ts";
import { Timings } from "./timings.ts";

/** What the editor shows besides the page. */
export interface EditorState {
  diagnostics: Diagnostic[];
  /** The document's inputs, by name, with the values the page shows. */
  inputs: Record<string, ExpandedInput>;
  /** Components the frame couldn't compile, load or run, and why. */
  problems: string[];
  /** The worker's processing, per change. */
  processing: Timings;
  /** The frame's part, per change: from the splices' arrival to the frame painted, as the frame reports it. */
  rendering: Timings;
  /** From a change's first key press (or opening) to the frame painted. */
  painted: Timings;
  /** How many times the worker's answers have changed the document, for views that follow it. */
  updates: number;
  /** What is at the caret, in the text the worker processed last. */
  hint?: PositionalHint;
}

/** The text after a fix or a completion, for the text area, and where its caret goes: past what was written. */
export interface TextReplacement {
  text: string;
  caret: number;
}

/** What the editor uses of the document's view in its sandbox: its splices, its components, `reveal`, and what it reports. */
export type Frame = Pick<View, "splice" | "components" | "reveal" | "on">;

/** A processor diagnostic as the renderer's rules for invalid text read it: the processed document's only. */
const forRenderer = (diagnostics: Diagnostic[]): NonNullable<Change["diagnostics"]> =>
  diagnostics.filter((d) => d.file === undefined).map((d) => ({ code: d.code, line: d.range.start.line, column: d.range.start.column }));

export class Editor {
  readonly state: EditorState = { diagnostics: [], inputs: {}, problems: [], processing: new Timings(), rendering: new Timings(), painted: new Timings(), updates: 0 };
  readonly #session: Session;
  readonly #frame: Frame;
  readonly #onChange: () => void;
  /** The built modules fetched from the registry, by `pack@version/path`, which the page's sandbox loads as code. */
  readonly #modules: Map<string, Blob>;
  /** What couldn't be fetched from the registry, listed with the components' problems. */
  #unfetched: string[] = [];
  /** The problem each use that failed is listed for, by its `use`, until it draws again. */
  readonly #failures = new Map<string, string>();
  /** The text the last input left, and the selection before the next one. */
  #text = "";
  /** The text the diagnostics shown are of, and the one the hint is of. */
  #processed: string | undefined;
  #hinted: string | undefined;
  #selection: Selection = { start: 0, end: 0 };
  /** Where the caret is: after an input, it moves there without the reader moving it. */
  #caret = 0;
  #request: Request | undefined;
  /** The origins the document came with, which the reader is never asked about; `"any"` for every origin. */
  #configured: ConfiguredOrigins = [];
  readonly #load: typeof loadData;
  #inputs: Record<string, unknown> = {};
  /** The document's other files as the reader edited them, by their path, over the request's until another opens. */
  #fileEdits: Record<string, string> = {};
  /** What the reader set in each example's own inputs (spec §7.8), by the example's number, then by name. */
  #exampleInputs: Record<number, Record<string, unknown>> = {};
  /** When each render sent to the frame started, for its paint. */
  readonly #rendering: number[] = [];

  /**
   * Runs with `worker` and `frame`; `onChange` is called when the state changes. The built modules fetched from the
   * registry go in `modules`, where the page's sandbox finds them. `load` asks the reader about the remote data's new
   * origins and fetches it (`loadData` by default).
   */
  constructor(worker: SessionPort, frame: Frame, onChange: () => void, modules = new Map<string, Blob>(), load: typeof loadData = loadData) {
    this.#frame = frame;
    this.#onChange = onChange;
    this.#modules = modules;
    this.#load = load;
    this.#session = new Session(
      worker,
      (update) => {
        this.#updated(update);
      },
      (message) => {
        this.state.problems = [message];
        onChange();
      },
      (hinted) => {
        this.#hint(hinted);
        onChange();
      },
      // Packs the document imports began being fetched, came, or couldn't be had: it opens again, showing which.
      ({ again, problems }) => {
        this.#unfetched = [...this.#unfetched, ...problems.filter((problem) => !this.#unfetched.includes(problem))];
        for (const problem of problems) this.#problem(problem);
        if (again) this.#reopen();
      },
      (urls) => {
        void this.#loadRemote(urls);
      },
    );
    frame.on("rendered", ({ ms }) => {
      const since = this.#rendering.shift();
      if (since === undefined) return;
      this.state.painted.add(performance.now() - since);
      this.state.rendering.add(ms);
      onChange();
    });
    frame.on("set", ({ input, value }) => {
      this.setInput(input, value);
    });
    frame.on("exampleSet", ({ example, input, value }) => {
      this.setExampleInput(example, input, value);
    });
    // A component that couldn't compile, load or run (W121, W118), or isn't allowed where it is used; a page's own
    // problem has none. A use that failed and draws again takes its problem off the list.
    frame.on("error", ({ component, code, message, use }) => {
      if (!component) return;
      const problem = `${code ? `${code} ` : ""}${component}: ${message}`;
      if (use !== undefined) this.#failures.set(use, problem);
      this.#problem(problem);
    });
    frame.on("recovered", ({ use }) => {
      const problem = this.#failures.get(use);
      this.#failures.delete(use);
      if (problem === undefined || [...this.#failures.values()].includes(problem)) return;
      this.state.problems = this.state.problems.filter((listed) => listed !== problem);
      onChange();
    });
  }

  /**
   * Opens `document`: its text is the text area's. Its nodes carry origins, which the renderer's keys come from, and
   * its tree has the definitions' examples, which a tool shows (spec §12.3).
   */
  open({ request }: DevtoolsDocument, at = performance.now()): string {
    this.#request = { ...request, origins: true, definitionExamples: true };
    this.#configured = request.allowedOrigins ?? [];
    this.#inputs = {};
    this.#fileEdits = {};
    this.#exampleInputs = {};
    this.#text = request.files?.[request.path] ?? "";
    this.#caret = 0;
    this.#unfetched = [];
    this.#failures.clear();
    this.state.problems = [];
    delete this.state.hint;
    this.#session.open(this.#request, this.#text, at);
    return this.#text;
  }

  /** Before an input: what is selected, which the input replaces. */
  beforeInput(selection: Selection): void {
    this.#selection = selection;
  }

  /** After an input, at `at`, the text area holds `text`, with its caret at `caret`. */
  input(text: string, caret: number, at = performance.now()): void {
    const edit = editOf(this.#text, text, this.#selection);
    this.#text = text;
    this.#caret = caret;
    this.#session.edit(edit, text, caret, at);
  }

  /**
   * The text became `text`, at `at`, in an editor elsewhere (the writer's, which the preview follows): the edit is what
   * changed between the two texts, and the caret goes past it. The same text again changes nothing.
   */
  follow(text: string, at = performance.now()): void {
    if (text === this.#text) return;
    const edit = changeOf(this.#text, text);
    this.#text = text;
    this.#caret = edit.start + edit.text.length;
    this.#session.edit(edit, text, this.#caret, at);
  }

  /**
   * The caret moved to `caret`, a UTF-16 offset, without an input: the hint follows it, and the page shows what is
   * at it (`View.reveal`). Typing moves it too, but the page doesn't follow that: it would mark every key press.
   */
  moveCaret(caret: number): void {
    this.#session.moveCaret(caret);
    if (caret === this.#caret) return;
    this.#caret = caret;
    this.#frame.reveal(codePointOffset(this.#text, caret));
  }

  /**
   * Makes a diagnostic's fix, as an input would, and gives the text after it for the text area. A fix is of the text
   * its diagnostic was found in, so after another input it does nothing (`undefined`) until the diagnostics come
   * again.
   */
  fix(fix: NonNullable<Diagnostic["fix"]>, at = performance.now()): TextReplacement | undefined {
    if (this.#text !== this.#processed) return undefined;
    return this.#replace(fix, at);
  }

  /** Writes `text` in place of what the hint is about, as a fix does: only in the text the hint is of. */
  complete(text: string, at = performance.now()): TextReplacement | undefined {
    const hint = this.state.hint;
    if (!hint || this.#text !== this.#hinted) return undefined;
    return this.#replace({ range: hint.range, text }, at);
  }

  #replace(fix: NonNullable<Diagnostic["fix"]>, at: number): TextReplacement {
    const edit = fixOf(this.#text, fix);
    this.#text = this.#text.slice(0, edit.start) + edit.text + this.#text.slice(edit.end);
    const caret = edit.start + edit.text.length;
    this.#session.edit(edit, this.#text, caret, at);
    return { text: this.#text, caret };
  }

  /** Gives the input `name` the value `value`, as the page's input components do: the document opens again with it. */
  setInput(name: string, value: unknown): void {
    this.#inputs = { ...this.#inputs, [name]: value };
    this.#reopen();
  }

  /**
   * Gives the input `name` of example `example` the value `value`, as an input component in the example does: the
   * document opens again with it, the example showing it, the document's own inputs unchanged.
   */
  setExampleInput(example: number, name: string, value: unknown): void {
    this.#exampleInputs = { ...this.#exampleInputs, [example]: { ...this.#exampleInputs[example], [name]: value } };
    this.#reopen();
  }

  /**
   * The document's file at `path` (one of its request's files besides its own text) now holds `text`, as the reader
   * edited it: the document opens again with it, as with a data file changed on disk. The edit lasts until another
   * document opens.
   */
  editFile(path: string, text: string): void {
    this.#fileEdits = { ...this.#fileEdits, [path]: text };
    this.#reopen();
  }

  /** The text of the document's file at `path` as it is now, the reader's edits in it; `undefined` for no such file. */
  fileText(path: string): string | undefined {
    return this.#fileEdits[path] ?? this.#request?.files?.[path];
  }

  /** The document as it is now, with the current text, files and inputs' values: a request to process it from scratch. */
  get document(): Request | undefined {
    const request = this.#request;
    if (!request) return undefined;
    const files = { ...request.files, ...this.#fileEdits, [request.path]: this.#text };
    const exampleInputs = { ...request.exampleInputs, ...this.#exampleInputs };
    return { ...request, files, inputs: { ...request.inputs, ...this.#inputs }, ...(Object.keys(exampleInputs).length > 0 ? { exampleInputs } : {}) };
  }

  /**
   * The remote data the document needs at `urls`: the reader is asked about their new origins, in the page, and what
   * the allowed ones gave opens the document again with it (origins are decided when it is validated). Data the
   * document came with isn't fetched again.
   */
  async #loadRemote(urls: readonly string[]): Promise<void> {
    const request = this.#request;
    if (!request) return;
    const needed = urls.filter((url) => !(url in (request.remote ?? {})));
    if (needed.length === 0) return;
    const { allowedOrigins, remote } = await this.#load(needed, { configured: this.#configured, document: request.path });
    const current = this.#request;
    if (current !== request) return;
    const known = request.allowedOrigins ?? [];
    // Every origin stays every origin; otherwise the reader's new ones join those the document came with.
    const allowed = known === "any" || allowedOrigins === "any" ? "any" : [...new Set([...known, ...allowedOrigins])];
    const widened = allowed === "any" ? known !== "any" : allowed.length > known.length;
    if (!widened && Object.keys(remote).length === 0) return;
    this.#request = { ...request, allowedOrigins: allowed, remote: { ...request.remote, ...remote } };
    this.#reopen();
  }

  /** The document again, with the current text and the inputs' values. */
  #reopen(): void {
    const document = this.document;
    if (document) this.#session.open(document, this.#text);
  }

  #updated(update: Update): void {
    // Before the components reach the frame, so the sandbox finds their modules.
    for (const [place, code] of Object.entries(update.modules ?? {})) this.#modules.set(place, code);
    if (update.components) void this.#frame.components(update.components);
    const change: Change = { text: update.text, diagnostics: forRenderer(update.diagnostics) };
    this.#rendering.push(update.since);
    this.#frame.splice(update.splices, change, { replace: update.opened, inputs: update.inputs });
    this.state.diagnostics = update.diagnostics;
    this.state.inputs = update.inputs;
    this.#processed = update.text;
    this.#hint(update);
    this.state.updates++;
    this.state.processing.add(update.ms);
    if (update.components) {
      this.state.problems = [...this.#unfetched];
      this.#failures.clear();
    }
    this.#onChange();
  }

  #hint({ hint, text }: CaretHint): void {
    this.#hinted = text;
    if (hint) this.state.hint = hint;
    else delete this.state.hint;
  }

  #problem(problem: string): void {
    if (!this.state.problems.includes(problem)) this.state.problems = [...this.state.problems, problem];
    this.#onChange();
  }
}
