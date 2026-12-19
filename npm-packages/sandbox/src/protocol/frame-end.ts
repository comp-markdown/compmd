// The frame's end of the protocol: it believes its port, which its parent gave it, and keeps the order the protocol
// asks for. The level comes first and once: before it, the frame acts on nothing, since its policy isn't narrowed yet.

import type { CodeLines, FileAnswer, FileOffer, FileParam, TypeStyle } from "@compmd/render";
import { messageOf } from "../message-of.ts";
import { frameModesIn } from "./frame-modes-in.ts";
import { HIGHLIGHT_MS, isChange, isMessage, SANDBOX_VERSION, TO_FRAME, type AskSink, type CompileRequest, type ComponentCode, type ErrorReason, type FrameFont, type FrameModes, type FromFrame, type Level, type Part, type Port, type Scheme, type ToFrame } from "./messages.ts";
import type { ObserverEntry } from "./observed.ts";
import { frameFontsIn, typeStyleIn } from "./type-style.ts";

/** A BCP 47 tag's characters, as the protocol's schema has them. */
const LANG_TAG = /^[A-Za-z0-9-]{1,35}$/;

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string");

/** What the frame does with each message; the frame runtime implements it. */
export interface FrameHandlers {
  /**
   * The frame's level and, for a permissive frame, its second policy: applied before this returns. `schemes` are the
   * host's own URL schemes, which the links and images it renders may use; the frame checks them again (spec §15).
   * `packs` is where the host serves the packs' files, which a link or an image from a pack's definition is under.
   */
  level(level: Level, policy: string | undefined, schemes: readonly string[], packs?: string): void;
  /** Loads the components' code; resolves once each is loaded, or shows its fallback. */
  code?(components: ComponentCode[]): Promise<void>;
  part?(part: Part): void;
  styles?(urls: string[]): void;
  /**
   * The page's colour scheme, which the frame's document takes; with the use's box's type when it changed with it,
   * which the frame's root takes before its components see the scheme.
   */
  scheme?(scheme: Scheme, style?: TypeStyle): void;
  /** The use's box's type in the page, which the frame's root takes, and the files of the fonts it names. */
  typeStyle?(style: TypeStyle, fonts: FrameFont[]): void;
  /** The use's box's language in the page, a BCP 47 tag, which the frame's root takes. */
  lang?(lang: string): void;
  /** The port for `host`, which only a permissive frame takes. */
  host?(port: MessagePort): void;
  /** Compiles a source: what only the compile frame does. */
  compile?(request: CompileRequest): Promise<{ code: string; css?: string }>;
  /** The parent asks the frame to record what passes in it and report it, or to stop. */
  observe?(on: boolean): void;
  /** The reader allowed `origin`: the page's images refused for it ask again (spec §15). */
  imagesAllowed?(origin: string): void;
  /** Files the frame shows changed: its uses with a file param keyed in `files`, and its images in `images`, ask again. */
  filesChanged?(files: ReadonlySet<string>, images: ReadonlySet<string>): void;
  /**
   * The use's box changed size, or the frame loaded: a use frame reports its component's natural size again, its
   * height at `width`, the box's inside.
   */
  box?(width: number): void;
  /** The use's box shows over the page's window, or is back in its place (spec §7.4, `expanded`). */
  expanded?(on: boolean): void;
  /** Why the frame's uses may not save, as the parent has it (`mode`, docs/component-state.md): each works its mode out again. */
  mode?(modes: FrameModes): void;
  /**
   * A message that changes what the frame shows came (`CHANGES`), the sandbox's or `@compmd/render`'s, after its own
   * handler: the frame settles again.
   */
  changed?(): void;
}

/** What the frame tells its parent. */
export interface FrameEnd {
  set(input: string, value: unknown): void;
  /** A component shows its fallback; `use` names the use, for a later `recovered`. */
  error(reason: ErrorReason, message: string, component?: string, use?: string): void;
  /** The use `use` of `component`, which failed, draws again. */
  recovered(component: string, use: string): void;
  /** A use frame's component threw after its `mount` or `update` returned, nothing catching it (spec §7.4). */
  uncaught(message: string): void;
  link(url: string): void;
  rendered(ms: number): void;
  size(width: number, height: number): void;
  /** Reports what the frame's observer recorded, once the parent asked. */
  observed(events: ObserverEntry[]): void;
  /**
   * Asks for an image of the frame's page by its `src`: its file, `undefined` when the parent gives none, or
   * `{ refused: origin }` when the reader hasn't allowed its origin (spec §15).
   */
  image(url: string): Promise<Blob | { refused: string } | undefined>;
  /** The reader asks to see the images of `origin`: the parent asks them, never the frame. */
  allowOrigin(origin: string): void;
  /**
   * Asks the parent for the tokens of a code block of what it sent: a `CodeHighlighter` for the frame's renderer.
   * `undefined` when the parent gives none, or doesn't answer within the level's `timeout`.
   */
  highlight(code: string, language: string): Promise<CodeLines | undefined>;
  /** Asks for a file param's file of the page frame's page (spec §7.4): a `FileSource` for its renderer. */
  file(param: FileParam): Promise<FileAnswer>;
  /** A component offers the reader a file param's file (`open`), as `how` asks: the parent decides whether it may. */
  open(param: FileParam, how?: FileOffer): void;
  /** A use's component asks for the use's box over the window, or back (`expand`): the parent decides whether it may. */
  expand(on: boolean): void;
  /**
   * A use's component asks for the page at `url` in the use's box, with the features `allow` names (`frame`): the
   * host's page decides whether it may.
   */
  frame(url: string, allow: readonly string[]): void;
  /** The reader clicked, touched or pressed a key in the frame (`acted`): the parent checks it against its own window. */
  acted(): void;
  /**
   * A use's component of `component` saves `contents` to its state file `param` (`save`, spec §7.4): resolves once the
   * parent wrote it, and rejects with the parent's reason when it refused it.
   */
  save(component: string, param: FileParam, contents: Blob): Promise<void>;
  /** How many messages that change what the frame shows it has taken. */
  readonly seen: number;
  /** The frame has settled after the first `seen` of them. */
  settled(seen: number): void;
  close(): void;
}


/**
 * Serves the frame's end on `port`, the one its parent gave it: says it is ready, then takes the parent's messages in
 * the protocol's order. Its asks (`ASKS`: `open`, `expand`, `frame`) go to `asks`, its parent's window in a browser,
 * and on `port` without it.
 *
 * @example
 * const parent = serveParent(port, { level: applyPolicy, code: load, part: render }, parentAsks(window.parent, key));
 * parent.set("region", "eu");
 */
export function serveParent(port: Port, handlers: FrameHandlers, asks: AskSink = port): FrameEnd {
  const post = (message: FromFrame) => {
    port.postMessage(message);
  };
  const ask = (message: FromFrame) => {
    asks.postMessage(message);
  };
  let level: Level | undefined;
  /** The images asked for and not answered yet, by URL. */
  const images = new Map<string, ((image: Blob | { refused: string } | undefined) => void)[]>();
  /** The code blocks asked for and not answered yet, by the request's `id`. */
  const blocks = new Map<number, (lines: CodeLines | undefined) => void>();
  let blocksAsked = 0;
  /** The files asked for and not answered yet, by the request's `id`. */
  const files = new Map<number, (answer: FileAnswer) => void>();
  let filesAsked = 0;
  /** The saves sent and not answered yet, by the request's `id`. */
  const saves = new Map<number, (refused: string | undefined) => void>();
  let savesSent = 0;
  let highlightTimeout = HIGHLIGHT_MS;
  let seen = 0;
  /** Counts a change, `@compmd/render`'s too, which its own listener on the port handles after this one. */
  const counting = ({ data }: { data: unknown }) => {
    if (level === undefined || !isChange(data)) return;
    seen += 1;
    // After the listeners of this message, `@compmd/render`'s among them, have run.
    queueMicrotask(() => handlers.changed?.());
  };
  const listener = ({ data, ports }: { data: unknown; ports?: readonly MessagePort[] }) => {
    counting({ data });
    if (!isMessage<ToFrame>(data, TO_FRAME)) return;
    if (data.type === "level") {
      if (level !== undefined) return;
      const schemes = Array.isArray(data.schemes) ? data.schemes.filter((scheme) => typeof scheme === "string") : [];
      handlers.level(data.level, data.policy, schemes, typeof data.packs === "string" ? data.packs : undefined);
      if (typeof data.timeout === "number" && data.timeout > 0) highlightTimeout = data.timeout;
      level = data.level;
      return;
    }
    if (level === undefined) return;
    switch (data.type) {
      case "ping":
        post({ type: "pong", n: data.n });
        break;
      case "code":
        void handlers.code?.(data.components).then(() => {
          post({ type: "loaded" });
        });
        break;
      case "part":
        handlers.part?.(data.part);
        break;
      case "styles":
        handlers.styles?.(data.urls);
        break;
      case "scheme": {
        const style = data.style === undefined ? undefined : typeStyleIn(data.style);
        handlers.scheme?.(data.scheme === "dark" ? "dark" : "light", style);
        break;
      }
      case "type-style": {
        const style = typeStyleIn(data.style);
        if (style) handlers.typeStyle?.(style, frameFontsIn(data.fonts));
        break;
      }
      case "lang":
        // A BCP 47 tag's characters only: the frame sets it as its root's `lang`, and trusts no message's shape.
        if (typeof data.lang === "string" && LANG_TAG.test(data.lang)) handlers.lang?.(data.lang);
        break;
      case "host": {
        const [hostPort] = ports ?? [];
        if (level === "permissive" && hostPort) handlers.host?.(hostPort);
        break;
      }
      case "compile": {
        const { id, name, language, runtime, code } = data;
        const request: CompileRequest = { name, language, code, ...(runtime === undefined ? {} : { runtime }) };
        handlers.compile?.(request).then(
          (compiled) => {
            post({ type: "compiled", id, name: request.name, ...compiled });
          },
          (error: unknown) => {
            post({ type: "failed", id, name: request.name, message: messageOf(error) });
          },
        );
        break;
      }
      case "observe":
        handlers.observe?.(data.on);
        break;
      case "fetched": {
        const answered = images.get(data.url) ?? [];
        images.delete(data.url);
        const answer = data.image instanceof Blob ? data.image : typeof data.refused === "string" ? { refused: data.refused } : undefined;
        for (const resolve of answered) resolve(answer);
        break;
      }
      case "images-allowed":
        if (typeof data.origin === "string") handlers.imagesAllowed?.(data.origin);
        break;
      case "files-changed":
        if (isStrings(data.files) && isStrings(data.images)) handlers.filesChanged?.(new Set(data.files), new Set(data.images));
        break;
      case "file-given": {
        const answered = files.get(data.id);
        files.delete(data.id);
        // The renderer takes only an answer of the shape its param takes.
        answered?.(data.answer);
        break;
      }
      case "box":
        if (typeof data.width === "number" && data.width >= 0) handlers.box?.(data.width);
        break;
      case "expanded":
        handlers.expanded?.((data as { on: unknown }).on === true);
        break;
      case "mode":
        handlers.mode?.(frameModesIn(data));
        break;
      case "saved": {
        const answered = saves.get(data.id);
        saves.delete(data.id);
        answered?.(typeof data.refused === "string" ? data.refused : undefined);
        break;
      }
      case "highlighted": {
        const answered = blocks.get(data.id);
        blocks.delete(data.id);
        // The renderer draws tokens only when their text is the block's: anything else keeps the text.
        answered?.(Array.isArray(data.lines) ? data.lines : undefined);
        break;
      }
    }
  };
  port.addEventListener("message", listener);
  port.start?.();
  post({ type: "ready", sandbox: SANDBOX_VERSION });
  return {
    set: (input, value) => {
      post({ type: "set", input, value });
    },
    error: (reason, message, component, use) => {
      post({ type: "error", reason, message, ...(component === undefined ? {} : { component }), ...(use === undefined ? {} : { use }) });
    },
    recovered: (component, use) => {
      post({ type: "recovered", component, use });
    },
    uncaught: (message) => {
      post({ type: "uncaught", message });
    },
    link: (url) => {
      post({ type: "link", url });
    },
    rendered: (ms) => {
      post({ type: "rendered", ms });
    },
    size: (width, height) => {
      post({ type: "size", width, height });
    },
    observed: (events) => {
      post({ type: "observed", events });
    },
    image: (url) =>
      new Promise((resolve) => {
        const waiting = images.get(url);
        if (waiting) {
          waiting.push(resolve);
          return;
        }
        images.set(url, [resolve]);
        post({ type: "image", url });
      }),
    allowOrigin: (origin) => {
      post({ type: "allow-origin", origin });
    },
    highlight: (code, language) =>
      new Promise((resolve) => {
        const id = ++blocksAsked;
        const timer = setTimeout(() => {
          blocks.delete(id);
          resolve(undefined);
        }, highlightTimeout);
        blocks.set(id, (lines) => {
          clearTimeout(timer);
          resolve(lines);
        });
        post({ type: "highlight", id, code, language });
      }),
    file: (param) =>
      new Promise((resolve) => {
        const id = ++filesAsked;
        files.set(id, resolve);
        post({ type: "file", id, param });
      }),
    open: (param, how) => {
      ask({ type: "open", param, ...(how === undefined ? {} : { how }) });
    },
    expand: (on) => {
      ask({ type: "expand", on });
    },
    frame: (url, allow) => {
      ask({ type: "frame", url, ...(allow.length > 0 ? { allow: [...allow] } : {}) });
    },
    acted: () => {
      ask({ type: "acted" });
    },
    save: (component, param, contents) =>
      new Promise((resolve, reject) => {
        const id = ++savesSent;
        saves.set(id, (refused) => {
          if (refused === undefined) resolve();
          else reject(new Error(refused));
        });
        ask({ type: "save", id, component, param, contents });
      }),
    get seen() {
      return seen;
    },
    settled: (count) => {
      post({ type: "settled", seen: count });
    },
    close: () => {
      port.removeEventListener("message", listener);
    },
  };
}
