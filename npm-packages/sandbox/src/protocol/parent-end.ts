// The parent's end of the protocol, one per frame it made: it waits for the frame's `ready`, gives it its level first,
// checks what the frame sends against the part it gave it, and stops a frame that stops answering.

import { BUSY_MS, offerIn, safeUrl, type CodeLines, type FileAnswer, type FileOffer, type FileParam, type TypeStyle } from "@compmd/render";
import { messageOf } from "../message-of.ts";
import { afterAwake } from "./awake.ts";
import { fileParamIn } from "./file-param-in.ts";
import { ASKS, ERROR_REASONS, FROM_FRAME, isChange, isMessage, SANDBOX_VERSION, type AskSource, type ComponentCode, type ErrorReason, type FrameFont, type FrameModes, type FromFrame, type Level, type Part, type Port, type Scheme, type ToFrame } from "./messages.ts";
import { shortened } from "./observed.ts";

export interface ChildOptions {
  level: Level;
  /** A permissive frame's second policy, with its pack's origins. */
  policy?: string;
  /** The host's own URL schemes, checked, which the links and images the frame renders may use (spec §15). */
  schemes?: readonly string[];
  /**
   * Where the host serves the packs' files, ending in `/`: a link or an image from a pack's definition, which names its
   * file by its place (spec §12.3), has its URL under it in the frame, as in the host's page.
   */
  packs?: string;
  /** Whether a component in the frame may set `input`: one of the frame's uses binds a param to it. */
  binds(input: string): boolean;
  /** The port for `host`, for a permissive frame of a pack given `host`. */
  host?: MessagePort;
  /**
   * How often to ping the frame, and how long it may not answer before it is stopped, in ms. A frame that hasn't said
   * `ready` that long after it connected, and at least `LOAD_MS`, never loaded its runtime, and is stopped too.
   */
  ping?: { every: number; timeout: number };
  /**
   * The file of an image a page frame asks for by its `src`, `undefined` for none, or `{ refused: origin }` when the
   * reader hasn't allowed its origin (spec §15). Strict code may have asked, so it gives only images of the page it
   * sent. Without it, the frame gets no images.
   */
  image?(url: string): Promise<Blob | { refused: string } | undefined>;
  /**
   * The frame asks for the reader to be asked about `origin`, from the button beside a refused image. Strict code may
   * have asked, so the parent asks only about an origin of images it sent the frame.
   */
  allowOrigin?(origin: string): void;
  /**
   * The tokens of a code block the frame asks for, by its text and language, or `undefined`. Strict code may have
   * asked, so it gives only blocks of what it sent the frame. Without it, the frame's blocks keep their text.
   */
  highlight?(code: string, language: string): Promise<CodeLines | undefined>;
  /**
   * The answer for a file param a page frame asks for (spec §7.4). Strict code may have asked, so it answers only for
   * a file param of the page it sent. Without it, the frame's files can't be had.
   */
  file?(param: FileParam): Promise<FileAnswer>;
  /**
   * The frame's component offers the reader a file param's file (spec §7.4). Strict code may have asked, at any time,
   * so the parent acts only for a file param of what it sent the frame, and only on a reader's click; `how` is checked.
   */
  open?(param: FileParam, how?: FileOffer): void;
  /**
   * The frame's component asks for its use's box over the window, or back (spec §7.4, `expand`). Strict code may have
   * asked, at any time, so the parent acts only on a reader's click.
   */
  expand?(on: boolean): void;
  /**
   * The frame's component asks for the page at `url` in its use's box, with the features `allow` names (spec §7.4,
   * `frame`). Code of the frame's level may have asked, at any time, with any address: whether it may is checked where
   * the page would be framed. Without it, the ask is dropped: a parent that isn't the host's page frames no page.
   */
  frame?(url: string, allow: readonly string[]): void;
  /**
   * The frame says the reader clicked, touched or pressed a key in it (docs/component-state.md, decision 5). Code of
   * the frame's level may have said it, at any time, so the parent takes it only while its own window has a reader's
   * click in the frame. Without it, the frame's saves are never written.
   */
  acted?(): void;
  /**
   * The frame's component of `component` saves `contents` to its state file `param` (spec §7.4): resolves once it is
   * written, rejects with why it is refused. Code of the frame's level may have asked, at any time, with any param,
   * so it is checked where it is written: a writable file param of a use of `component` the parent sent the frame,
   * after the reader acted in it, in `edit`, within the cap. Without it, every save is refused.
   */
  save?(component: string, param: FileParam, contents: Blob): Promise<void>;
  /**
   * Where the frame's asks (`open`, `expand`, `frame`, `acted`, `save`) come from, its window's messages in a browser (`frameAsks`):
   * given it, the parent takes none from the port. Without it, they come on the port.
   */
  asks?: AskSource;
}

/**
 * How long a frame may take to load its runtime and say `ready` at least, in ms, whatever its `timeout` for answering:
 * loading takes longer than answering a ping, on a slow device most of all.
 */
export const LOAD_MS = 5000;

/**
 * Why the parent stopped listening to a frame: it is of another protocol version, it stopped answering, it never said
 * `ready`, since its runtime didn't load (refused by its policy, not found, or the network failed), or it loaded
 * documents the parent didn't give it, by navigating itself (docs/running-components-in-the-sandbox.md, decision 10).
 */
export type ChildFailure = { reason: "version"; version: number } | { reason: "hung" } | { reason: "unloaded" } | { reason: "navigated" };

/**
 * What happened to a frame of the document at `url`, after "its frame" or "the page's frame", for an `error`'s
 * message.
 *
 * @example
 * `its frame ${failureText({ reason: "unloaded" }, url)}`; // "its frame didn't load its runtime from app://localhost/frames/strict.html"
 */
export function failureText(failure: ChildFailure, url: string): string {
  switch (failure.reason) {
    case "hung":
      return "stopped answering";
    case "version":
      return `is of protocol version ${String(failure.version)}`;
    case "unloaded":
      return `didn't load its runtime from ${url}: is the frame document served there, and does its policy allow the files next to it?`;
    case "navigated":
      return "loaded documents it wasn't given: its code navigated it";
  }
}

export interface ChildEvents {
  set: { input: string; value: unknown };
  error: { reason: ErrorReason; component?: string; use?: string; message: string };
  /** A use that failed draws again, as the frame says: code of its level may have said it, so it only clears a listing. */
  recovered: { component: string; use: string };
  /**
   * The frame's component threw after its `mount` or `update` returned (spec §7.4), as the frame says: the parent
   * names the component, and the message is at most 2,000 characters.
   */
  uncaught: { message: string };
  link: { url: string };
  loaded: Record<string, never>;
  rendered: { ms: number };
  size: { width: number; height: number };
  /**
   * The frame is of another version, stopped answering or never loaded its runtime: the parent removes it, and its
   * use shows its fallback.
   */
  failed: ChildFailure;
  /** What the frame's observer reports, unchecked (`observedOf` checks each event); only while the parent asks. */
  observed: { events: unknown[] };
  /** The frame set an input none of its uses binds, and the parent dropped it. */
  refused: { input: string };
}

/** The most events a parent takes from one `observed` message; a frame that has more reports them later. */
const BATCH = 2000;

/** The largest width or height a frame may report for its content, in CSS pixels: a long page, never an endless one. */
export const MAX_SIZE = 1_000_000;

/** `size` as a box's width or height: from 0 to `MAX_SIZE`. */
const within = (size: number): number => Math.min(Math.max(size, 0), MAX_SIZE);

/** Whether `reason` is one of the protocol's reasons a component shows its fallback. */
const isReason = (reason: unknown): reason is ErrorReason => ERROR_REASONS.includes(reason as ErrorReason);

export interface ChildEnd {
  code(components: ComponentCode[]): void;
  part(part: Part): void;
  styles(urls: string[]): void;
  /** The page's colour scheme; with the use's box's type when it changed with it, which the frame takes at once. */
  scheme(scheme: Scheme, style?: TypeStyle): void;
  /** The use's box's type in the page, which the frame's root takes, with the files of the fonts it names. */
  typeStyle(style: TypeStyle, fonts?: FrameFont[]): void;
  /** The use's box's language in the page, a BCP 47 tag, which the frame's root takes. */
  lang(lang: string): void;
  /** Sends a message of `@compmd/render`'s protocol, for a page frame, once the frame has its level. */
  send(message: unknown): void;
  /**
   * `port`, posting as it does, and counting each change it sends, as `send` does: for `@compmd/render`'s
   * `connectFrame` on the same port, so `settled` counts its renders and splices too.
   */
  counting(port: Port): Port;
  /** Asks the frame to record what passes in it and report it (`observed`), or to stop. */
  observe(on: boolean): void;
  /** Tells the frame the reader allowed `origin`: its images refused for it ask again. */
  imagesAllowed(origin: string): void;
  /** Tells the frame files it shows changed: its uses with a file param keyed in `files`, and its images in `images`. */
  filesChanged(files: readonly string[], images: readonly string[]): void;
  /** Tells a use frame its box changed size, with its inside's `width`: it reports its component's natural size again (`size`). */
  box(width: number): void;
  /** Tells a use frame its box shows over the window, or is back in its place (spec §7.4, `expanded`). */
  expanded(on: boolean): void;
  /** Tells the frame why its uses may not save (`mode`, docs/component-state.md): each works its mode out again. */
  mode(modes: FrameModes): void;
  /**
   * Resolves once the frame has settled after everything sent it so far (`settled` with that count), once it is
   * closed or stopped, or after `BUSY_MS`: a frame's code may never say it.
   */
  settled(): Promise<void>;
  on<T extends keyof ChildEvents>(type: T, listener: (event: ChildEvents[T]) => void): void;
  close(): void;
}

type Listeners = { [T in keyof ChildEvents]: ((event: ChildEvents[T]) => void)[] };

/**
 * Connects to the frame on `port`, the end the parent kept of the frame's port.
 *
 * @throws Error when `host` is given to a strict frame.
 * @example
 * const child = connectChild(port, { level: "strict", binds: (input) => bound.has(input) });
 * child.code(components);
 * child.part({ node, inputs });
 * child.on("set", ({ input, value }) => setInput(input, value));
 */
export function connectChild(port: Port, options: ChildOptions): ChildEnd {
  if (options.host && options.level !== "permissive") throw new Error("only a permissive frame is given host");
  const listeners: Listeners = { set: [], error: [], recovered: [], uncaught: [], link: [], loaded: [], rendered: [], size: [], failed: [], observed: [], refused: [] };
  const emit = <T extends keyof ChildEvents>(type: T, event: ChildEvents[T]) => {
    for (const listener of listeners[type]) listener(event);
  };
  /** What waits for the frame's `ready`; `undefined` once it came. */
  let waiting: (() => void)[] | undefined = [];
  let closed = false;
  /** Whether the parent asked the frame to report: it takes `observed` only then. */
  let observing = false;
  const whenReady = (send: () => void) => {
    if (closed) return;
    if (waiting) waiting.push(send);
    else send();
  };
  /** The messages sent that change what the frame shows, and the count the frame last settled after. */
  let changes = 0;
  let settledAfter = 0;
  /** What waits for the frame to settle after the changes sent. */
  let settling: (() => void)[] = [];
  const settle = () => {
    const waiting = settling;
    settling = [];
    for (const resolve of waiting) resolve();
  };
  /** Sends a sandbox message, or one of `@compmd/render`'s, once the frame is ready. */
  const post = (message: unknown) => {
    whenReady(() => {
      if (isChange(message)) changes += 1;
      port.postMessage(message);
    });
  };

  let pings: ReturnType<typeof setInterval> | undefined;
  let sent = 0;
  let answered = 0;
  /**
   * How long the frame has left a ping unanswered, in ms, counted a ping at a time: this window's thread may be the
   * frame's too, and a stretch it was busy for, when the frame couldn't answer either, counts as one ping (`awake.ts`).
   */
  let silentFor = 0;
  const stop = (failure: ChildFailure) => {
    close();
    emit("failed", failure);
  };
  // A frame whose runtime never loads says nothing at all: without this, its use would wait for it forever. Its time
  // is this thread's awake time, since a busy thread it shares keeps it from loading.
  const cancelUnloaded = options.ping
    ? afterAwake(Math.max(options.ping.timeout, LOAD_MS), () => {
        if (waiting) stop({ reason: "unloaded" });
      })
    : () => undefined;
  const startPings = ({ every, timeout }: { every: number; timeout: number }) => {
    pings = setInterval(() => {
      if (answered < sent) {
        silentFor += every;
        if (silentFor >= timeout) {
          stop({ reason: "hung" });
          return;
        }
      }
      sent += 1;
      port.postMessage({ type: "ping", n: sent } satisfies ToFrame);
    }, every);
  };

  const listener = ({ data }: { data: unknown }) => {
    if (!isMessage<FromFrame>(data, FROM_FRAME)) return;
    if (data.type === "ready") {
      if (!waiting) return;
      if (data.sandbox !== SANDBOX_VERSION) {
        stop({ reason: "version", version: data.sandbox });
        return;
      }
      port.postMessage({
        type: "level",
        level: options.level,
        ...(options.policy === undefined ? {} : { policy: options.policy }),
        ...(options.schemes?.length ? { schemes: [...options.schemes] } : {}),
        ...(options.packs === undefined ? {} : { packs: options.packs }),
        // A frame waits for its blocks' tokens as long as it may take to answer.
        ...(options.ping ? { timeout: options.ping.timeout } : {}),
      } satisfies ToFrame);
      if (options.host) port.postMessage({ type: "host" } satisfies ToFrame, [options.host]);
      const queued = waiting;
      waiting = undefined;
      cancelUnloaded();
      for (const send of queued) send();
      if (options.ping) startPings(options.ping);
      return;
    }
    if (waiting) return;
    switch (data.type) {
      case "pong":
        // Only an answer to a ping sent and not answered yet: `Infinity` or a made-up count would keep a hung frame alive.
        if (Number.isInteger(data.n) && data.n > answered && data.n <= sent) {
          answered = data.n;
          silentFor = 0;
        }
        break;
      case "set": {
        // A frame may set only what one of its uses is bound to; strict code may have written this message.
        const input = data.input as unknown;
        if (typeof input === "string" && options.binds(input)) emit("set", { input, value: data.value });
        // As text: strict code may have written anything as the input's name.
        else emit("refused", { input: String(input) });
        break;
      }
      case "error": {
        // Strict code may have written it: only an error of the protocol's shape reaches the host.
        const { reason, message, component, use } = data as { reason: unknown; message: unknown; component: unknown; use: unknown };
        if (!isReason(reason) || typeof message !== "string" || (component !== undefined && typeof component !== "string")) break;
        emit("error", { reason, message, ...(component === undefined ? {} : { component }), ...(typeof use === "string" ? { use } : {}) });
        break;
      }
      case "recovered": {
        const { component, use } = data as { component: unknown; use: unknown };
        if (typeof component === "string" && typeof use === "string") emit("recovered", { component, use });
        break;
      }
      case "uncaught": {
        const message = data.message as unknown;
        if (typeof message === "string") emit("uncaught", { message: shortened(message) });
        break;
      }
      case "link": {
        // The URL and when it comes are the frame's code's, not a reader's click: only one a page may follow goes on,
        // and the host shows it to the reader before anything opens (spec §15 rule 4).
        const url = data.url as unknown;
        const safe = typeof url === "string" ? safeUrl(url, options.schemes) : undefined;
        if (safe !== undefined) emit("link", { url: safe });
        break;
      }
      case "loaded":
        emit("loaded", {});
        break;
      case "rendered":
        if (Number.isFinite(data.ms)) emit("rendered", { ms: data.ms });
        break;
      case "size":
        // A size the page can lay out: a number from 0 up to `MAX_SIZE`, so a frame can't make its box endless.
        if (Number.isFinite(data.width) && Number.isFinite(data.height)) emit("size", { width: within(data.width), height: within(data.height) });
        break;
      case "observed":
        // Unasked, it is a report no one wants, and code of the frame's level may have sent it.
        if (observing && Array.isArray(data.events)) emit("observed", { events: data.events.slice(0, BATCH) });
        break;
      case "image": {
        // Strict code may have written anything as the URL: one that isn't text gets no answer.
        const { url } = data as { url: unknown };
        if (typeof url !== "string") break;
        void (options.image?.(url) ?? Promise.resolve(undefined))
          .catch(() => undefined)
          .then((answer) => {
            if (closed) return;
            const given = answer instanceof Blob ? { image: answer } : answer ? { refused: answer.refused } : {};
            port.postMessage({ type: "fetched", url, ...given } satisfies ToFrame);
          });
        break;
      }
      case "allow-origin": {
        // Strict code may have sent it: the origin is checked against the frame's images where it is asked about.
        const { origin } = data as { origin: unknown };
        if (typeof origin === "string") options.allowOrigin?.(origin);
        break;
      }
      case "highlight": {
        // Strict code may have written anything: a request that isn't an id with text gets no answer.
        const { id, code, language } = data as { id: unknown; code: unknown; language: unknown };
        if (typeof id !== "number" || typeof code !== "string" || typeof language !== "string") break;
        void (options.highlight?.(code, language) ?? Promise.resolve(undefined))
          .catch(() => undefined)
          .then((lines) => {
            if (closed) return;
            port.postMessage({ type: "highlighted", id, ...(lines ? { lines } : {}) } satisfies ToFrame);
          });
        break;
      }
      case "file": {
        // Strict code may have written anything: a request that isn't an id with a file param gets no answer.
        const { id } = data as { id: unknown };
        const param = fileParamIn((data as { param: unknown }).param);
        if (typeof id !== "number" || !param) break;
        void (options.file?.(param) ?? Promise.resolve<FileAnswer>({ unavailable: "missing" }))
          .catch((): FileAnswer => ({ unavailable: "missing" }))
          .then((answer) => {
            if (!closed) port.postMessage({ type: "file-given", id, answer } satisfies ToFrame);
          });
        break;
      }
      case "open":
      case "expand":
      case "frame":
      case "acted":
      case "save":
        // Given `asks`, they come there only.
        if (!options.asks) takeAsk(data);
        break;
      case "settled":
        // For an older change, the frame isn't settled yet: it will say so again for the latest.
        if (data.seen === changes) {
          settledAfter = changes;
          settle();
        }
        break;
      case "compiled":
      case "failed":
        // The compile frame's; its own parent end reads them (`connectCompiler`).
        break;
    }
  };
  /** The frame's asks, which code of its level may have sent at any time: whether each may is checked where it acts. */
  function takeAsk(data: FromFrame) {
    switch (data.type) {
      case "open": {
        const param = fileParamIn((data as { param: unknown }).param);
        if (param) options.open?.(param, offerIn((data as { how?: unknown }).how));
        break;
      }
      case "expand":
        options.expand?.((data as { on: unknown }).on === true);
        break;
      case "frame": {
        // An ask that isn't an address with names is dropped.
        const { url, allow = [] } = data as { url: unknown; allow?: unknown };
        if (typeof url === "string" && Array.isArray(allow) && allow.every((feature) => typeof feature === "string")) options.frame?.(url, allow);
        break;
      }
      case "acted":
        options.acted?.();
        break;
      case "save":
        takeSave(data);
        break;
    }
  }
  /** A save the frame asks for: one that isn't of the protocol's shape gets no answer, any other one an answer. */
  function takeSave({ id, component, param, contents }: Record<string, unknown>) {
    const given = fileParamIn(param);
    if (typeof id !== "number" || typeof component !== "string" || !given || !(contents instanceof Blob)) return;
    const written = options.save ? options.save(component, given, contents) : Promise.reject(new Error(`${component}: the save to ${given.key} is refused: the host writes no state files`));
    void written.then(
      () => {
        if (!closed) port.postMessage({ type: "saved", id } satisfies ToFrame);
      },
      (error: unknown) => {
        if (!closed) port.postMessage({ type: "saved", id, refused: shortened(messageOf(error)) } satisfies ToFrame);
      },
    );
  }
  const askListener = ({ data }: { data: unknown }) => {
    if (!waiting && isMessage<FromFrame>(data, ASKS)) takeAsk(data);
  };
  port.addEventListener("message", listener);
  port.start?.();
  options.asks?.addEventListener("message", askListener);

  function close() {
    closed = true;
    cancelUnloaded();
    if (pings !== undefined) clearInterval(pings);
    port.removeEventListener("message", listener);
    options.asks?.removeEventListener("message", askListener);
    // A frame that went, or was stopped, holds nothing up.
    settle();
  }

  return {
    code: (components) => {
      post({ type: "code", components } satisfies ToFrame);
    },
    part: (part) => {
      post({ type: "part", part } satisfies ToFrame);
    },
    styles: (urls) => {
      post({ type: "styles", urls } satisfies ToFrame);
    },
    scheme: (scheme, style) => {
      post({ type: "scheme", scheme, ...(style ? { style: { ...style } } : {}) } satisfies ToFrame);
    },
    typeStyle: (style, fonts) => {
      post({ type: "type-style", style: { ...style }, ...(fonts?.length ? { fonts: [...fonts] } : {}) } satisfies ToFrame);
    },
    lang: (lang) => {
      post({ type: "lang", lang } satisfies ToFrame);
    },
    send: (message) => {
      post(message);
    },
    counting: (through) => ({
      postMessage: (message, transfer) => {
        if (isChange(message)) changes += 1;
        through.postMessage(message, transfer);
      },
      addEventListener: (type, listener) => {
        through.addEventListener(type, listener);
      },
      removeEventListener: (type, listener) => {
        through.removeEventListener(type, listener);
      },
      start: () => through.start?.(),
    }),
    observe: (on) => {
      if (on === observing) return;
      observing = on;
      post({ type: "observe", on } satisfies ToFrame);
    },
    imagesAllowed: (origin) => {
      post({ type: "images-allowed", origin } satisfies ToFrame);
    },
    filesChanged: (files, images) => {
      post({ type: "files-changed", files: [...files], images: [...images] } satisfies ToFrame);
    },
    box: (width) => {
      post({ type: "box", width } satisfies ToFrame);
    },
    expanded: (on) => {
      post({ type: "expanded", on } satisfies ToFrame);
    },
    mode: (modes) => {
      post({ type: "mode", ...modes } satisfies ToFrame);
    },
    settled: () => {
      // Messages waiting for `ready` count once sent: until then the frame isn't settled.
      if (closed || (!waiting && settledAfter === changes)) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, BUSY_MS);
        settling.push(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
    on: (type, listener) => {
      listeners[type].push(listener);
    },
    close,
  };
}
