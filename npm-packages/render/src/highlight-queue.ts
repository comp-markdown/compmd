// The code blocks of a document waiting to be highlighted, one at a time: the highlighter is asked for a block's
// tokens, which are drawn, and the next block is asked for a task later, so a render of many blocks never tokenizes
// them all in one frame. Blocks on screen go first, as an `IntersectionObserver` reports them, which reads no layout.
// A block whose text changed is asked for again with its new text, and one that is gone is dropped.
import { drawTokens, type CodeHighlighter } from "./highlight.ts";
import { nextTask } from "./next-task.ts";

/**
 * How long a block's tokens may take, in ms: a highlighter that never answers keeps that block's text, and the queue
 * goes on to the next (audit B10). Loading a language's grammar the first time takes well under it.
 */
export const HIGHLIGHT_TIMEOUT_MS = 10_000;

/**
 * Whether `job`'s block left its document since it was asked for. A block asked for before it was placed, as a slot's
 * is before its component puts it in its box, hasn't left: only one that was in its document and isn't is gone.
 */
const hasLeft = ({ target, placed }: Job): boolean => placed && !target.isConnected;

/** A block waiting: what to ask for, and what to tell once it is drawn or dropped. */
interface Job {
  target: HTMLElement;
  /** Whether the block was in its document when it was asked for. */
  placed: boolean;
  code: string;
  language: string;
  highlight: CodeHighlighter;
  /** How long its tokens may take, in ms. */
  timeout: number;
  done: () => void;
}

/** One document's queue. */
class HighlightQueue {
  static readonly #all = new WeakMap<Document, HighlightQueue>();
  /** The blocks waiting, by their `<code>`, in the order they were asked for. */
  readonly #waiting = new Map<HTMLElement, Job>();
  /** The blocks on screen, as the observer last said. */
  readonly #shown = new WeakSet<Element>();
  readonly #observer: IntersectionObserver | undefined;
  #running = false;
  /** The block being highlighted, out of `#waiting`, with what tells its highlighter it is gone. */
  #current: { target: HTMLElement; gone: AbortController } | undefined;

  static of(document: Document): HighlightQueue {
    let queue = HighlightQueue.#all.get(document);
    if (!queue) HighlightQueue.#all.set(document, (queue = new HighlightQueue(document)));
    return queue;
  }

  private constructor(document: Document) {
    const Observer = document.defaultView?.IntersectionObserver;
    this.#observer = Observer
      ? new Observer((entries) => {
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting) this.#shown.add(target);
            else this.#shown.delete(target);
          }
        })
      : undefined;
  }

  /** Asks for `job`'s block: in place of what it waited for before, which is told it is done. */
  add(job: Job): void {
    const before = this.#waiting.get(job.target);
    if (before) {
      this.#waiting.delete(job.target);
      before.done();
    } else {
      this.#observer?.observe(job.target);
    }
    this.#waiting.set(job.target, job);
    if (!this.#running) void this.#run();
  }

  /** The block is gone: it isn't highlighted, and if it is being highlighted now, its highlighter is told. */
  drop(target: HTMLElement): void {
    if (this.#current?.target === target) this.#current.gone.abort();
    const job = this.#waiting.get(target);
    if (!job) return;
    this.#forget(job);
    job.done();
  }

  #forget(job: Job): void {
    this.#waiting.delete(job.target);
    this.#observer?.unobserve(job.target);
  }

  /** The next block: the first on screen, else the first asked for. */
  #next(): Job | undefined {
    for (const job of this.#waiting.values()) if (this.#shown.has(job.target)) return job;
    return this.#waiting.values().next().value;
  }

  async #run(): Promise<void> {
    this.#running = true;
    try {
      for (;;) {
        // A task first: the render that asked is placed, and the observer has had its say.
        await nextTask();
        const job = this.#next();
        if (!job) break;
        this.#forget(job);
        await this.#highlight(job);
        job.done();
      }
    } finally {
      this.#running = false;
    }
  }

  /**
   * Asks for `job`'s tokens and draws them, unless its block has been asked for again meanwhile, or they take longer
   * than its `timeout`: then the block keeps its text, and tokens that come later are dropped. A block that is gone,
   * dropped or left its document, is never asked for, and its tokens are never drawn: its highlighter's signal says
   * so, for one that loads a grammar before it tokenizes.
   */
  async #highlight(job: Job): Promise<void> {
    const { target, code, language, highlight, timeout } = job;
    if (hasLeft(job)) return;
    const gone = new AbortController();
    this.#current = { target, gone };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<undefined>((resolve) => {
      timer = setTimeout(resolve, timeout, undefined);
    });
    try {
      const lines = await Promise.race([Promise.resolve().then(() => highlight(code, language, gone.signal)), late]);
      if (lines && !gone.signal.aborted && !hasLeft(job) && !this.#waiting.has(target)) drawTokens(target, code, lines);
    } catch {
      // The block keeps its text.
    } finally {
      clearTimeout(timer);
      this.#current = undefined;
    }
  }
}

/**
 * Highlights `target`, a block's `<code>` holding `code` as its lines, with `highlight`, when its turn comes in its
 * document's queue: its tokens drawn unless the block has changed or gone since. Resolves once they are drawn, or the
 * block is dropped, asked for again, or keeps its text, its tokens not come within `timeout` ms among them.
 */
export function highlightCode(target: HTMLElement, code: string, language: string, highlight: CodeHighlighter, timeout = HIGHLIGHT_TIMEOUT_MS): Promise<void> {
  return new Promise((done) => {
    HighlightQueue.of(target.ownerDocument).add({ target, placed: target.isConnected, code, language, highlight, timeout, done });
  });
}

/** `target`'s block is gone: whatever it waited for isn't highlighted. */
export function dropHighlight(target: HTMLElement): void {
  HighlightQueue.of(target.ownerDocument).drop(target);
}
