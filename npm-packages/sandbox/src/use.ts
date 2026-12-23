// One use in a frame of its own: the frame document of its level, the protocol's parent end on the port the parent
// gives it, and the frame over a sizer of its component's natural size, which it reports. The host's page frames strict and permissive uses this way,
// and a permissive frame its strict ones (docs/running-components-in-the-sandbox.md, decision 1).

import { BUSY_MS, fileSources, languageOf, sameType, typeStyleOf, type ExpandedInput, type ExpandedUse, type FileAnswer, type FileOffer, type FileParam, type TypeStyle } from "@compmd/render";
import { fontFilesOf, namesFonts } from "./box-fonts.ts";
import { fallbackUntilDrawn } from "./fallback-until-drawn.ts";
import { frameAsks } from "./frame-asks.ts";
import { followLoads, sandboxedFrame } from "./frame-loads.ts";
import { placeFrame } from "./frame-placement.ts";
import { framedNode } from "./framed-node.ts";
import { networkPolicy } from "./frame/narrow.ts";
import { pageConfirmation } from "./page-confirmation.ts";
import { pageRefusedNotice } from "./page-refused.ts";
import { givenPlayer } from "./given-origin.ts";
import { playerAddress } from "./player-address.ts";
import { playerFrame } from "./player-frame.ts";
import type { ProviderPage } from "./provider-page.ts";
import { componentNames, neededCode } from "./needed-code.ts";
import { forSent, sentBlocks, type FrameHighlight } from "./frames-highlight.ts";
import type { Observer } from "./observer.ts";
import { boundInputs } from "./protocol/inputs.ts";
import { FrameSaves, type SaveSink } from "./frame-saves.ts";
import { fileKeyOf, fileParamOfKey, HELLO, SANDBOX_VERSION, type ComponentCode, type FrameModes, type Level, type Scheme } from "./protocol/messages.ts";
import { connectChild, type ChildEnd, type ChildEvents } from "./protocol/parent-end.ts";
import { sentFiles } from "./sent-files.ts";
import { sizerIn } from "./sizer.ts";

export interface UseFrameOptions {
  /** The frame document of the use's level: `strict.html` or `permissive.html`. */
  url: string;
  level: Level;
  /** A permissive use's origins. */
  network?: readonly string[];
  /** A port for `host`, for a permissive use of a pack given `host`. */
  host?: () => MessagePort;
  /** The document's components: the frame gets the code of those its use holds. */
  code: readonly ComponentCode[];
  /** The code the frame needs with the files the host's page fetched for it, when it fetches them (`withModuleFiles`). */
  withFiles?: (needed: readonly ComponentCode[]) => Promise<ComponentCode[]> | undefined;
  node: ExpandedUse;
  inputs: Readonly<Record<string, ExpandedInput>>;
  /** The use's fallback, which its box shows until the frame says its component has mounted (spec §7.4). */
  fallback?: Element;
  /** The number of the example the use is in (spec §7.8); absent for the document's. */
  example?: number;
  styles?: readonly string[];
  /** The host's own URL schemes, checked, which the links and images the frame renders may use (spec §15). */
  schemes?: readonly string[];
  /** Where the host serves the packs' files, ending in `/`, which the frame's links and images to them are under. */
  packs?: string;
  /** The tokens of a code block in the use's slots, which the frame asks for; asked only for a block of its node. */
  highlight?: FrameHighlight;
  ping?: { every: number; timeout: number };
  /**
   * The answers for the file params of the use and its slots' uses, by `fileKeyOf`, which the frame gets with its
   * part: it never asks for a file (docs/files-in-the-sandbox.md, decision 6). Without it, its files can't be had.
   */
  files?: (params: readonly FileParam[]) => Promise<Record<string, FileAnswer>>;
  /** The frame's component offers the reader a file param's file (`open`): passed on only for a file param of its node. */
  open?: (param: FileParam, how?: FileOffer) => void;
  /** The frame's component asks for the use's box over the window, or back (`expand`), which `expanded` answers. */
  expand?: (on: boolean) => void;
  /**
   * The frame's component asks for the page at `url` in the use's box, with the features `allow` names (`frame`):
   * whoever gives it checks the ask, and shows the page with `showPage`. Without it, the ask is dropped.
   */
  frame?: (url: string, allow: readonly string[]) => void;
  /**
   * The button beside a use refused its file asks for the reader to be asked about `origin`: passed on only for an
   * origin its last part's files were refused for. Once allowed, the frame's `allowed` sends the part again.
   */
  allowOrigin?: (origin: string) => void;
  /**
   * Writes a save of the frame's component to its use's state file (spec §7.4), once the frame's parent checked it: a
   * state file of the use or its slots' uses it sent, of the component that asks, after a reader's action in the frame
   * (`FrameSaves`). The host's writer, through its modes, or the parent's own parent. Without it, every save is refused.
   */
  save?: SaveSink;
  /** The reader acted in the frame, as this window confirmed: for a parent that tells its own parent. */
  acted?: () => void;
  /** Why the frame's uses may not save, at first (`mode`); `UseFrame.mode` changes it. */
  modes?: FrameModes;
  on: { [T in keyof ChildEvents]?: (event: ChildEvents[T]) => void };
  /** The observer of the window the frame is made in, which records the frame and the messages on its port. */
  observer?: Observer;
  /**
   * The frame took a new size from its box, which the window's observer of the box gives in a rendering step: the
   * window settles again, waiting for the frame's answer to its new width.
   */
  moved?: () => void;
}

export interface UseFrame {
  readonly iframe: HTMLIFrameElement;
  update(node: ExpandedUse, inputs: Readonly<Record<string, ExpandedInput>>): void;
  code(code: readonly ComponentCode[]): void;
  /** Sends the page's theme tokens, as `@compmd/render`'s `theme` message. */
  theme(tokens: Readonly<Record<string, string>>): void;
  /** The host's stylesheets, in place of those the frame had. */
  styles(urls: readonly string[]): void;
  /** The page's colour scheme, which the frame's document takes. */
  scheme(scheme: Scheme): void;
  /** Sends the box's type to the frame's root again when it changed: after the host switched its theme. */
  restyle(): void;
  /** Resolves once the frame has settled after everything sent it, its size applied; or it is gone. */
  settled(): Promise<void>;
  /**
   * The reader allowed `origin`: when the last part's files were refused for it, the part goes again with its files
   * answered anew, and the frame asks them again (`images-allowed`).
   */
  allowed(origin: string): void;
  /**
   * Files changed, those whose params `changed` takes: when the use or its slots' uses have one, the part goes again
   * with its files answered anew, and the frame's uses that read them ask again (`files-changed`).
   */
  filesChanged(changed: (param: FileParam) => boolean): void;
  /** The use's box shows over the window, or is back in its place: the frame's component that asked is told. */
  expanded(on: boolean): void;
  /** Why the frame's uses may not save now (`mode`): sent, and again after each load. */
  mode(modes: FrameModes): void;
  /**
   * Shows `page` in the use's box in place of the component's frame, which stays, hidden, until the use's node or code
   * changes: then the page goes, and the component shows again (docs/embeds.md). A page whose site would refuse to play
   * where the frames are served shows the notice in its place, as `showRefusal` does (`playerAddress`).
   */
  showPage(page: ProviderPage): void;
  /**
   * Shows the host's notice of a page it won't frame, with the use's fallback, in place of the component's frame, until
   * the use or its code changes, as `showPage` does. Nothing without a fallback.
   */
  showRefusal(): void;
  /**
   * Shows the host's question about `page`, with its full address, in place of the component's frame, and `page` once
   * the reader confirms it on the host's own button; both go, as `showPage`'s page does, when the use or its code changes.
   */
  confirmPage(page: ProviderPage): void;
  destroy(): void;
}

/** The next use frame's key in this window, which the use ids its frame reports are prefixed with. */
let nextFrame = 0;

/**
 * Loads of a use frame the parent didn't start, within `UNASKED_WITHIN` ms, after which the frame is failed: its code
 * keeps navigating it, and each frame loaded again would only run it again (docs/running-components-in-the-sandbox.md,
 * decision 10). A widget an editor moves doesn't move that often.
 */
const UNASKED_LOADS = 3;
const UNASKED_WITHIN = 10_000;

/**
 * Frames `options.node` in `target`. The frame connects after each load of its document the parent started, and gets
 * its level, code and part each time. After any other load, its code navigating it or its element moved, as when an
 * editor moves its widget, what loaded gets nothing, and the parent loads the frame's document again.
 *
 * @example
 * const frame = frameUse(box, { url: strictUrl, level: "strict", code, node, inputs, on: { set: ({ input, value }) => setInput(input, value) } });
 * frame.update(next, inputs);
 */
export function frameUse(target: Element, options: UseFrameOptions): UseFrame {
  const document = target.ownerDocument;
  const iframe = sandboxedFrame(document, options.node.type === "code" ? (options.node.component?.name ?? "") : options.node.name);
  const placed = sizerIn(target, options.node.type === "componentInline");
  const { sizer, takeNaturalSize } = placed;
  const drawn = options.fallback ? fallbackUntilDrawn(target, sizer, options.fallback) : () => undefined;
  let node = options.node;
  let inputs = options.inputs;
  /** The example the use is in (spec §7.8), whose components the frame finds its node's in. */
  const inExample = options.example === undefined ? {} : { example: options.example };
  let bound = boundInputs([node]);
  /** The code blocks of the node sent, which alone the frame gets tokens for. */
  const blocks = sentBlocks();
  blocks.rendered([node]);
  /** The file params of the node sent, which alone the frame may offer the reader. */
  const files = sentFiles();
  files.rendered([node]);
  /** The saves of the frame, checked against the node sent and the reader's actions in the frame. */
  const saves = new FrameSaves(iframe, options.save ?? ((component, param) => Promise.reject(new Error(`${component}: the save to ${param.key} is refused: the host writes no state files`))), options.acted);
  saves.rendered([node]);
  let modes: FrameModes = options.modes ?? {};
  /** The parts sent, counted, so only the latest is sent once its files are answered. */
  let parts = 0;
  /** Resolves once the latest part is sent: its files take a while to answer. */
  let partSent: Promise<void> = Promise.resolve();
  /** The origins the latest part's files were refused for, which alone the frame may ask about. */
  let refused = new Set<string>();
  /** Sends `end` the use's node and inputs, with the answers for its files. */
  const sendPart = (end: ChildEnd) => {
    const sent = ++parts;
    const asked = fileSources([node]);
    const send = (answers?: Record<string, FileAnswer>) => {
      if (sent !== parts) return;
      refused = new Set(Object.values(answers ?? {}).flatMap((answer) => (typeof answer === "object" && "refused" in answer ? [answer.refused] : [])));
      end.part({ node: framedNode(node, target), inputs: { ...inputs }, ...inExample, ...(answers ? { files: answers } : {}) });
    };
    const answered = options.files && asked.length > 0 ? options.files(asked).catch(() => undefined) : undefined;
    if (!answered && !codeSent) {
      send();
      return;
    }
    partSent = Promise.all([answered, latestCodeSent()]).then(([answers]) => {
      send(answers);
    });
  };
  let code = options.code;
  /** The components the use has held: only added to, since one the use drops is still mounted when its code goes. */
  const needed = componentNames([node]);
  /** The code sent, counted, so only the latest is sent once its files are had. */
  let codes = 0;
  /** Resolves once the latest code is sent; `undefined` when it is: its modules' files may take a while. */
  let codeSent: Promise<void> | undefined;
  /** The part goes after the code its components need, also when newer code came while it waited. */
  const latestCodeSent = async () => {
    while (codeSent) await codeSent;
  };
  /** Sends `end` the code its use needs. */
  const sendCode = (end: ChildEnd) => {
    const sent = ++codes;
    const components = neededCode(code, needed);
    codeSent = options.withFiles?.(components)?.then((given) => {
      if (sent !== codes) return;
      codeSent = undefined;
      end.code(given);
    });
    if (!codeSent) end.code(components);
  };
  let styles = options.styles ?? [];
  let tokens: Readonly<Record<string, string>> | undefined;
  let scheme: Scheme | undefined;
  let child: ChildEnd | undefined;
  /** When each load the parent didn't start came, within the last `UNASKED_WITHIN` ms. */
  let unasked: number[] = [];
  /** Resolves once the frame has connected the first time, or is gone before it did. */
  let connected: () => void = () => undefined;
  const first = new Promise<void>((resolve) => {
    connected = resolve;
  });
  const key = `f${String(nextFrame++)}`;
  /** The box's type as last sent, which the frame's root has. */
  let sentType: TypeStyle | undefined;
  /**
   * Sends `style` again with the files of the document's own fonts it names (spec §9.4), once they are had, while it
   * is still the type sent: the frame declares them, which the page's `@font-face` rules don't reach.
   */
  const sendFonts = (style: TypeStyle) => {
    if (!namesFonts(style.family)) return;
    void fontFilesOf(style.family).then((fonts) => {
      if (sentType === style && fonts.length > 0) child?.typeStyle(style, fonts);
    });
  };
  /** The box's language as last sent, which the frame's root has. */
  let sentLang: string | undefined;
  /** Sends the box's language when it changed since it was last sent: its `lang` param, the document's, the page's. */
  const relang = () => {
    const now = languageOf(target);
    if (now === sentLang) return;
    sentLang = now;
    child?.lang(now);
  };
  /** Sends the box's type and language when they changed since they were last sent: its params, a theme, the page's styles. */
  const restyle = () => {
    relang();
    const now = typeStyleOf(target);
    if (sentType && sameType(now, sentType)) return;
    sentType = now;
    child?.typeStyle(now);
    sendFonts(now);
  };
  const { observer } = options;
  const id = observer?.frame(options.level, { kind: "use", component: iframe.title }, options.network);
  const connect = () => {
    child?.close();
    const { port1, port2 } = new MessageChannel();
    // A new key for each load it greets: a document the frame navigated to has none.
    const asks = frameAsks(iframe);
    iframe.contentWindow?.postMessage({ type: HELLO, version: SANDBOX_VERSION, key: asks.key }, "*", [port2]);
    const end = connectChild(observer && id !== undefined ? observer.port(id, port1) : port1, {
      level: options.level,
      asks,
      ...(options.network ? { policy: networkPolicy(options.network) } : {}),
      ...(options.schemes?.length ? { schemes: options.schemes } : {}),
      ...(options.packs === undefined ? {} : { packs: options.packs }),
      binds: (input) => bound.has(input),
      ...(options.host ? { host: options.host() } : {}),
      ...(options.highlight ? { highlight: forSent(blocks, options.highlight) } : {}),
      ...(options.ping ? { ping: options.ping } : {}),
      ...(options.open
        ? {
            open: (param: FileParam, how?: FileOffer) => {
              if (files.has(fileKeyOf(param))) options.open?.(param, how);
            },
          }
        : {}),
      ...(options.expand ? { expand: options.expand } : {}),
      ...(options.frame ? { frame: options.frame } : {}),
      ...(options.allowOrigin
        ? {
            allowOrigin: (origin: string) => {
              if (refused.has(origin)) options.allowOrigin?.(origin);
            },
          }
        : {}),
      acted: () => {
        saves.acted();
      },
      save: (component, param, contents) => saves.save(component, param, contents),
    });
    saves.loaded();
    if (observer && id !== undefined) {
      observer.connected(id, end);
      // Before the use's own listener, which removes the frame: it went because it failed.
      end.on("failed", ({ reason }) => {
        observer.gone(id, reason);
      });
      end.on("refused", ({ input }) => {
        observer.refused(id, input);
      });
      // The component by this window's records: the frame's code may have said anything.
      end.on("uncaught", ({ message }) => {
        observer.threw(id, iframe.title, message);
      });
    }
    // The component's natural size, which the box takes as if it held the component.
    end.on("size", ({ width, height }) => {
      takeNaturalSize(width, height);
    });
    // The component mounted in the frame: its drawing takes the fallback's place.
    end.on("rendered", drawn);
    // A use id is its window's: this frame's key goes in front, so ids from different frames never meet.
    const { error, recovered, ...rest } = options.on;
    if (error) {
      end.on("error", (event) => {
        error(event.use === undefined ? event : { ...event, use: `${key}/${event.use}` });
      });
    }
    if (recovered) {
      end.on("recovered", (event) => {
        recovered({ ...event, use: `${key}/${event.use}` });
      });
    }
    for (const [type, listener] of Object.entries(rest)) end.on(type as keyof ChildEvents, listener as (event: unknown) => void);
    if (styles.length > 0) end.styles([...styles]);
    if (scheme) end.scheme(scheme);
    sentType = typeStyleOf(target);
    end.typeStyle(sentType);
    sendFonts(sentType);
    sentLang = languageOf(target);
    end.lang(sentLang);
    sendCode(end);
    if (tokens) end.send({ type: "theme", tokens: { ...tokens } });
    // Before the part, so its use mounts in the mode it has.
    end.mode(modes);
    sendPart(end);
    end.box(sizer.getBoundingClientRect().width);
    child = end;
    connected();
  };
  // A message always arrives with the sizer's width, which a frame off screen may not have been given yet: so a box
  // below the fold has its size before it is scrolled to.
  const placement = placeFrame(iframe, sizer, (width) => {
    child?.box(width);
    options.moved?.();
  });
  const loads = followLoads(iframe, options.url, {
    started: connect,
    other: () => {
      child?.close();
      child = undefined;
      const at = performance.now();
      unasked = [...unasked.filter((then) => at - then < UNASKED_WITHIN), at];
      if (unasked.length < UNASKED_LOADS) {
        loads.load();
        return;
      }
      const failure = { reason: "navigated" } as const;
      if (id !== undefined) observer?.gone(id, failure.reason);
      options.on.failed?.(failure);
    },
  });
  loads.load();
  sizer.append(iframe);
  /** What the box shows in place of the component's frame, a provider's page or the notice of a refused one. */
  let covering: Element | undefined;
  const closePage = () => {
    if (!covering) return;
    covering.remove();
    covering = undefined;
    iframe.style.visibility = "";
  };
  const cover = (element: Element) => {
    closePage();
    covering = element;
    // Hidden, not removed: moving or removing a frame reloads it, and the component keeps its state for when it shows again.
    iframe.style.visibility = "hidden";
    sizer.append(element);
  };
  const showRefusal = () => {
    if (options.fallback) cover(pageRefusedNotice(document, options.fallback));
  };
  const showPage = (page: ProviderPage) => {
    const player = playerAddress(options.url, page.url, givenPlayer());
    if (player === undefined) showRefusal();
    else cover(playerFrame(document, page, iframe.title, player));
  };
  return {
    iframe,
    update: (next, nextInputs) => {
      // Another input of the document changing leaves a playing page as it is; a change of the use, its node or an input
      // it reads, doesn't.
      const reads = (from: Readonly<Record<string, ExpandedInput>>) => JSON.stringify([...bound].map((name) => from[name]));
      if (JSON.stringify(next) !== JSON.stringify(node) || reads(nextInputs) !== reads(inputs)) closePage();
      node = next;
      inputs = nextInputs;
      bound = boundInputs([next]);
      blocks.rendered([next]);
      files.rendered([next]);
      saves.rendered([next]);
      // After the render that updates this, once the page has flushed the box's new params.
      queueMicrotask(restyle);
      const before = needed.size;
      for (const name of componentNames([next])) needed.add(name);
      if (!child) return;
      if (needed.size > before) sendCode(child);
      sendPart(child);
    },
    code: (next) => {
      closePage();
      code = next;
      if (child) sendCode(child);
    },
    theme: (next) => {
      tokens = next;
      child?.send({ type: "theme", tokens: { ...next } });
    },
    styles: (next) => {
      styles = next;
      child?.styles([...next]);
    },
    scheme: (next) => {
      scheme = next;
      relang();
      // The box's colour changes with the scheme: it goes in the same message, so the component draws once, in both.
      const now = typeStyleOf(target);
      if (sentType && sameType(now, sentType)) {
        child?.scheme(next);
        return;
      }
      sentType = now;
      child?.scheme(next, now);
      sendFonts(now);
    },
    restyle,
    settled: async () => {
      // A frame that never loads, or a file that never comes, holds nothing up for longer than a drawing could.
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([first.then(() => partSent), new Promise((resolve) => (timer = setTimeout(resolve, BUSY_MS)))]);
      clearTimeout(timer);
      await child?.settled();
    },
    allowed: (origin) => {
      const end = child;
      if (!end || !refused.has(origin)) return;
      sendPart(end);
      // After the part, whose files the frame's uses then ask again.
      void partSent.then(() => {
        end.imagesAllowed(origin);
      });
    },
    filesChanged: (changed) => {
      const end = child;
      const keys = files.filter((key) => changed(fileParamOfKey(key)));
      if (!end || keys.length === 0) return;
      sendPart(end);
      void partSent.then(() => {
        end.filesChanged(keys, []);
      });
    },
    expanded: (on) => {
      child?.expanded(on);
    },
    mode: (next) => {
      modes = next;
      child?.mode(next);
    },
    showPage,
    showRefusal,
    confirmPage: (next) => {
      cover(
        pageConfirmation(document, next.url, options.fallback, () => {
          showPage(next);
        }),
      );
    },
    destroy: () => {
      closePage();
      loads.stop();
      drawn();
      placement.stop();
      connected();
      child?.close();
      placed.remove();
      if (id !== undefined) observer?.gone(id, "removed");
    },
  };
}
