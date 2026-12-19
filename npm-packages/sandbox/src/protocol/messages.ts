// The sandbox's frame protocol (docs/sandbox-protocol.md): the messages between a frame and its parent, the window
// that made it. They travel on the port `@compmd/render`'s frame protocol uses too, beside its own.

import type { CodeLines, ExpandedInput, ExpandedUse, FileAnswer, FileOffer, FileParam, TypeStyle, ViewReason } from "@compmd/render";

/**
 * The protocol's version, in `hello` and `ready`: a frame of another version gets nothing. 2 added `highlight` and
 * `highlighted`, and the level's `timeout`; 3 made a use frame's `size` its component's natural size, and added `box`
 * (docs/sizing-components.md); 4 gave `compile`, `compiled` and `failed` an `id`, and code's components their `pack`
 * (docs/sandbox-protocol.md, decisions 6 and 7); 5 added `lang`; 6 added `uncaught` (spec §7.4); 7 added `file`,
 * `file-given` and `open`, `part`'s `files`, and the reason `file` (docs/files-in-the-sandbox.md), then `expand`,
 * `expanded` and `frame` (docs/embeds.md), which a frame that doesn't know them never sends; 8 sends `open`, `expand`
 * and `frame` as window messages (`ASKS`), with the key `hello` gives; 9 gives `scheme` the box's type when it changed
 * with the scheme, so a frame takes both at once, then `mode`, `saved`, `acted` and `save`, and a file param's
 * `write` (docs/component-state.md), which an end that doesn't know them ignores: a frame without `mode` saves nothing.
 */
export const SANDBOX_VERSION = 9;

/** What the parent first posts to the frame's window, with the frame's port and the key of its asks (`ASK`). */
export const HELLO = "compmd-sandbox";

/**
 * What a frame posts to its parent's window, `{ type: ASK, key, message }`, for each of its `ASKS`, with the key its
 * `hello` gave: a window message reaches the parent after the reader's click that made it, where one on the port may
 * come before the parent sees the frame focused (docs/sandbox-protocol.md, *The asks*).
 */
export const ASK = "compmd-sandbox-ask";

/** A frame's trust level; trusted code never runs in a frame. */
export type Level = "strict" | "permissive";

/**
 * The colour scheme of the page around a frame, which the frame's document takes: a frame of another scheme than its
 * page's shows as an opaque box, and its components couldn't follow the page.
 */
export type Scheme = "light" | "dark";

/**
 * A component as a frame gets it, with its level: compiled text with its binding, a built module the host's page holds,
 * or a built module by its URL. One of a level above the frame's comes without code: the frame can't hold it, and its
 * uses show their fallbacks.
 */
export type ComponentCode = Runnable | ComponentIdentity;

/**
 * A component's name and level, which every component's code has, and `print: "fallback"` when its uses print their
 * fallback (spec §7.3, §14).
 */
export interface ComponentIdentity {
  name: string;
  level: Level | "trusted";
  /** The pack it comes from; absent for a document's own. A permissive frame runs only its own pack's permissive code. */
  pack?: string;
  print?: "fallback";
  /** The number of the example it is a component of (spec §7.8); absent for the document's own. */
  example?: number;
}

/**
 * Where a component is kept beside the others: its name, with its example's number for an example's, since an
 * example's `card` is not the document's.
 */
export const entryOf = ({ name, example }: Pick<ComponentIdentity, "name" | "example">): string => (example === undefined ? name : `${String(example)}:${name}`);

/**
 * A component with its code. A built module the host's page holds is a `Blob`, whose bytes the frames share, with its
 * place (`pack@version/path`), by which a frame knows it has it already. A module by its URL is a built module's plain
 * mount, or, with a `binding`, a pack's source component the host compiled ahead (a Svelte one's styles in its `css`
 * export). Code given as text or a `Blob` may import
 * library packs (docs/sharing-library-packs.md), which come with it in `libraries`, by the name it imports.
 */
export type Runnable = ComponentIdentity & (
  | { binding: "react" | "svelte" | "plain"; code: string; css?: string; libraries?: Libraries }
  | { binding: "plain"; code: Blob; place: string; libraries?: Libraries }
  | { module: { url: string; integrity: string }; binding?: "react" | "svelte" }
);

/** Library packs' modules by the name code imports them by. */
export type Libraries = Readonly<Record<string, LibraryCode>>;

/**
 * A library pack's module: its place (`pack@version/path`), by which a frame loads it once, its file as a `Blob` the
 * host's page has checked, and the libraries it imports in turn.
 */
export interface LibraryCode {
  place: string;
  code: Blob;
  libraries?: Libraries;
}

/** The binding a component compiled from `language` mounts through (spec §7.6). */
export function bindingOf(language: CompileRequest["language"]): "react" | "svelte" | "plain" {
  return language === "jsx" || language === "tsx" ? "react" : language === "svelte" ? "svelte" : "plain";
}

/** Whether `component` comes with code to run. */
export const hasCode = (component: ComponentCode): component is Runnable => "code" in component || "module" in component;

/**
 * The use a frame renders: its node, its slots as expanded nodes in it, and the document's inputs. A code block a code
 * renderer renders is its own node, so the frame has its `alt` and code, its fallback (spec §7.7).
 */
export interface Part {
  node: ExpandedUse;
  inputs: Record<string, ExpandedInput>;
  /** The number of the example the use is in (spec §7.8), whose components its node names; absent for the document. */
  example?: number;
  /**
   * The answers for the file params of the use and its slots' uses, by `fileKeyOf`: the frame never asks for a file
   * (docs/files-in-the-sandbox.md, decision 6), and a file it wasn't given can't be had.
   */
  files?: Record<string, FileAnswer>;
}

/**
 * What a file param's answer is kept by, and what a parent checks a frame's ask against: all that decides the answer,
 * so two uses of one file share it, and a frame can't ask for it with another `accept` than the tree's.
 */
export const fileKeyOf = ({ destination, read, pack, url, accept, write }: FileParam): string => JSON.stringify([destination, read, pack, url, accept ?? null, write === true]);

/** The file param a key of `fileKeyOf` stands for; its `key` is none of the answer's, so it is empty. */
export function fileParamOfKey(key: string): FileParam {
  const [destination, read, pack, url, accept, write] = JSON.parse(key) as [FileParam["destination"], boolean, boolean, string, string[] | null, boolean];
  return { key: "", url, destination, pack, read, ...(accept === null ? {} : { accept }), ...(write ? { write: true as const } : {}) };
}

/**
 * Why the uses of a frame's page or part may not save, as its parent says (`mode`): for every use (`reason`), and for
 * the uses of a component by its name (`reasons`); a use frame works out the rest itself (docs/component-state.md).
 */
export interface FrameModes {
  reason?: ViewReason;
  reasons?: Readonly<Record<string, ViewReason>>;
}

/** A source to compile, for the compile frame. */
export interface CompileRequest {
  name: string;
  language: "jsx" | "tsx" | "svelte" | "js" | "ts";
  runtime?: string;
  code: string;
}

/** A file of a face of a document's own font, as a frame gets it: the face's name, its weight and style, and the file. */
export interface FrameFont {
  name: string;
  weight: "normal" | "bold";
  style: "normal" | "italic";
  file: Blob;
}

/** Messages from a parent to its frame, on the frame's port. `host` carries its port in the message's ports. */
export type ToFrame =
  /** `timeout`: how long the frame waits for an answer to its `highlight`, in ms (`HIGHLIGHT_MS` without it). */
  | { type: "level"; level: Level; policy?: string; schemes?: readonly string[]; packs?: string; timeout?: number }
  | { type: "code"; components: ComponentCode[] }
  | { type: "part"; part: Part }
  | { type: "styles"; urls: string[] }
  /**
   * The page's colour scheme; with the use's box's type when it changed with it (its colour), which the frame's root
   * takes first, so a component sees the scheme and its colours change at once and draws once (version 9).
   */
  | { type: "scheme"; scheme: Scheme; style?: TypeStyle }
  /**
   * The use's box's type in the page (spec §7.4), which the frame's root takes, so what the component draws inherits it;
   * with the files of the document's own fonts its family names (spec §9.4), which the frame declares.
   */
  | { type: "type-style"; style: TypeStyle; fonts?: FrameFont[] }
  /** The use's box's language in the page (spec §7.4), which the frame's root takes, so the component's `lang` is it. */
  | { type: "lang"; lang: string }
  | { type: "host" }
  | { type: "ping"; n: number }
  /** `id` is the parent's own count, which the answer repeats: two components of one name are two requests. */
  | ({ type: "compile"; id: number } & CompileRequest)
  /** Record what passes in the frame, and report it, or stop (docs/devtools.md, decision 6). */
  | { type: "observe"; on: boolean }
  /**
   * The answer to the frame's `image`: the image's file, or none when the parent can't or won't give it, or `refused`
   * with its origin when the reader hasn't allowed that origin (spec §15).
   */
  | { type: "fetched"; url: string; image?: Blob; refused?: string }
  /** The reader allowed the origin `origin`: the frame's images, and its uses' files, refused for it ask again (spec §15). */
  | { type: "images-allowed"; origin: string }
  /**
   * Files the frame shows changed, as the host learned (docs/component-files.md, decision 14): its uses with a file
   * param among `files` (by `fileKeyOf`) and its images with a `src` among `images` ask for them again. A use frame
   * gets it after a `part` with its files answered anew.
   */
  | { type: "files-changed"; files: string[]; images: string[] }
  /** The answer to the page frame's `file` with the same `id` (spec §7.4). */
  | { type: "file-given"; id: number; answer: FileAnswer }
  /**
   * The answer to the frame's `highlight` with the same `id`: the block's tokens, or none for a language the host's
   * highlighter doesn't cover, a block the parent didn't send, or a failure (docs/host-highlighter.md).
   */
  | { type: "highlighted"; id: number; lines?: CodeLines }
  /**
   * The use's box changed size, or the frame loaded, with the width of the box's inside: a use frame measures its
   * component's natural height at that width, and its natural width, and reports them. A browser pauses a frame's own
   * observers while it is off screen, and may not give it its new size then, never its messages.
   */
  | { type: "box"; width: number }
  /**
   * The use's box shows over the page's window (`on`), or is back in its place, after the frame's `expand` or the
   * reader's Escape (spec §7.4): the component that asked is told, in `context.expanded`.
   */
  | { type: "expanded"; on: boolean }
  /**
   * Why the frame's uses may not save (docs/component-state.md, decision 7), as the host's page has it: none of them
   * edits with a `reason`, nor the uses of a component `reasons` names; each use works its mode out from it. Sent
   * before the first `part` and each time it changes (a read-only view, a print, the host's configuration).
   */
  | ({ type: "mode" } & FrameModes)
  /** The answer to the frame's `save` with the same `id`: written, or refused with why (spec §7.4). */
  | { type: "saved"; id: number; refused?: string };

/**
 * Why a component shows its fallback: `@compmd/render`'s reasons (its file can't be had among them), code that didn't
 * load, a level the frame can't hold.
 */
export type ErrorReason = "missing" | "threw" | "file" | "failed" | "not-here";

/** Every reason, as a message from a frame may name it. */
export const ERROR_REASONS: readonly ErrorReason[] = ["missing", "threw", "file", "failed", "not-here"];

/** The diagnostics a sandbox reports itself, at rendering (spec §10.2). */
export type SandboxDiagnostic = "W118" | "W121" | "W133";

/** The diagnostic each reason is, when it is one. */
const DIAGNOSTICS: Partial<Record<ErrorReason, SandboxDiagnostic>> = { threw: "W118", failed: "W121", file: "W133" };

/**
 * The diagnostic a component's fallback is, by why it shows: code that threw or stopped answering is W118, code that
 * didn't compile or load (an import it may not make, a module that doesn't match its file) W121, a file param's file
 * that can't be had W133. A component the request didn't give, or one of a level its frame can't hold, is none: the
 * processor reports the first, and the second is the sandbox's design.
 */
export function diagnosticOf(reason: ErrorReason): SandboxDiagnostic | undefined {
  return DIAGNOSTICS[reason];
}

/** Messages from a frame to its parent. `set` has `@compmd/render`'s shape, so a page frame's comes as it is. */
export type FromFrame =
  | { type: "ready"; sandbox: number }
  | { type: "loaded" }
  | { type: "set"; input: string; value: unknown }
  /** `use` names the use that shows its fallback, which a later `recovered` names too; ids under a frame's own are prefixed by its parent. */
  | { type: "error"; reason: ErrorReason; component?: string; use?: string; message: string }
  /** A use that failed draws again, by the `use` its `error` named. */
  | { type: "recovered"; component: string; use: string }
  /**
   * A use frame's component threw after its `mount` or `update` returned, nothing catching it (spec §7.4): W118, its
   * drawing kept. Once for each message until the next `part`. The parent names the component, never the frame.
   */
  | { type: "uncaught"; message: string }
  | { type: "link"; url: string }
  | { type: "rendered"; ms: number }
  /**
   * A use frame's component's natural size, which the parent gives the use's box (docs/sizing-components.md, *The
   * mechanism*); a page frame's content's size, which the parent sets on the frame.
   */
  | { type: "size"; width: number; height: number }
  | { type: "pong"; n: number }
  /** The answer to the `compile` of the same `id`. */
  | { type: "compiled"; id: number; name: string; code: string; css?: string }
  | { type: "failed"; id: number; name: string; message: string }
  /** What the frame's observer recorded since its last report, once its parent asked: `ObserverEntry` events, unchecked. */
  | { type: "observed"; events: unknown[] }
  /** A page frame asks for an image of its page, by its `src`: it has no network. */
  | { type: "image"; url: string }
  /**
   * The reader asks, by the button beside a refused image, to see the images of `origin`: the parent asks them, with
   * its own question, and only about an origin of images it sent the frame (spec §15).
   */
  | { type: "allow-origin"; origin: string }
  /**
   * A frame asks for the tokens of a code block of its page or part, by its text and fence language, `id` its own
   * count: it loads no highlighter, and the host's page highlights for it, only a block of what it sent the frame.
   */
  | { type: "highlight"; id: number; code: string; language: string }
  /**
   * A page frame asks for a file param's file of its page, `id` its own count (spec §7.4): the parent answers only for
   * a file param of the trees and splices it sent the frame.
   */
  | { type: "file"; id: number; param: FileParam }
  /**
   * A use's component offers the reader a file param's file (`open`, spec §7.4): the parent acts only for a file param
   * of what it sent the frame, and only while its own window has a reader's click (docs/files-in-the-sandbox.md, decision 9),
   * saving or viewing it as `how` asks, the host's choice without it.
   */
  | { type: "open"; param: FileParam; how?: FileOffer }
  /**
   * A use's component asks for the use's box to show over the window, or back (`expand`, spec §7.4): the parent acts
   * only while its own window has a reader's click, and answers with `expanded`.
   */
  | { type: "expand"; on: boolean }
  /**
   * A use's component asks for the page at `url` in the use's box, in a frame of the host's page's own, with the
   * features `allow` names (`frame`, spec §7.4; docs/embeds.md): the host's page acts only for a permissive use, an
   * address of an origin its pack is given, and while its own window has a reader's click.
   */
  | { type: "frame"; url: string; allow?: string[] }
  /**
   * The reader clicked, touched or pressed a key in the frame (docs/component-state.md, decision 5): the parent takes
   * it only while its own window has a reader's click in the frame, and lets the frame's saves be written after it.
   */
  | { type: "acted" }
  /**
   * A use's component of `component` saves `contents` to its state file, the writable file param `param` (spec §7.4),
   * `id` the frame's own count: the parent writes it only for a writable file param of a use of `component` it sent
   * the frame, after the reader acted in the frame, in `edit`, within the cap, and answers with `saved`.
   */
  | { type: "save"; id: number; component: string; param: FileParam; contents: Blob }
  /**
   * The frame has settled after the first `seen` messages that change what it shows (`CHANGES`): its uses drawn, its
   * own frames settled and sized, its images and fonts loaded, then a layout done at once with nothing moving.
   */
  | { type: "settled"; seen: number };

/** Every message type, each way: what the schema (`protocol.schema.json`) has too. */
export const TO_FRAME: readonly ToFrame["type"][] = ["level", "code", "part", "styles", "scheme", "type-style", "lang", "host", "ping", "compile", "observe", "fetched", "images-allowed", "files-changed", "file-given", "highlighted", "box", "expanded", "mode", "saved"];
export const FROM_FRAME: readonly FromFrame["type"][] = ["ready", "loaded", "set", "error", "recovered", "uncaught", "link", "rendered", "size", "pong", "compiled", "failed", "observed", "image", "allow-origin", "highlight", "file", "open", "expand", "frame", "acted", "save", "settled"];

/**
 * The messages from a frame its parent acts on only on a reader's click in it, or that may show over it, or follow
 * one: its asks. `save` comes the same way, so it never passes the `acted` it follows.
 */
export const ASKS: readonly FromFrame["type"][] = ["open", "expand", "frame", "acted", "save"];

/** How long a frame waits for its `highlight` to be answered, in ms, when its level doesn't say: the block keeps its text. */
export const HIGHLIGHT_MS = 5000;

/**
 * The messages that change what a frame shows, the sandbox's and `@compmd/render`'s: a parent counts those it sends, and
 * a frame those it takes, in the order the port keeps, so `settled` says for which it settled.
 */
export const CHANGES: readonly string[] = ["code", "part", "styles", "scheme", "type-style", "lang", "render", "splices", "theme", "box", "expanded", "mode"];

/** Whether `data` is a message that changes what a frame shows. */
export const isChange = (data: unknown): boolean => typeof data === "object" && data !== null && CHANGES.includes(String((data as { type?: unknown }).type));

/** What the protocol needs of a port: a `MessagePort` is one. It is `@compmd/render`'s, with transfers and ports. */
export interface Port {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: { data: unknown; ports?: readonly MessagePort[] }) => void): void;
  removeEventListener(type: "message", listener: (event: { data: unknown; ports?: readonly MessagePort[] }) => void): void;
  start?(): void;
}

/** Where a frame posts its asks (`ASKS`): its parent's window, in a browser. */
export type AskSink = Pick<Port, "postMessage">;

/** Where a parent takes its frame's asks (`ASKS`) from: its own window's messages from that frame, in a browser. */
export type AskSource = Pick<Port, "addEventListener" | "removeEventListener">;

/** Whether `data` is a message of one of `types`, by its `type`. */
export function isMessage<T extends { type: string }>(data: unknown, types: readonly T["type"][]): data is T {
  return typeof data === "object" && data !== null && types.includes((data as { type?: unknown }).type as T["type"]);
}
