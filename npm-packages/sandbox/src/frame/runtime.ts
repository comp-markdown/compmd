// The frame runtime (docs/running-components-in-the-sandbox.md, Q7): what runs in `strict.html` and
// `permissive.html` before any component. It takes its port from its parent only, adds a permissive frame's second
// policy before it loads code, and renders its part: the page (frame mode, through `@compmd/render`'s frame protocol
// on the same port) or one use with its slots.
// A component of a lower level gets a nested strict frame; one of a higher level shows its fallback.

import { createRegion, fallbackMessage, measureZoomViews, type FileAnswer, type FileParam, type FontSource, type ImageSource, type ModeReport, type Page, type Region, type StateFiles, type TypeStyle } from "@compmd/render";
import { serveFrame, type Port as RenderPort } from "@compmd/render/frame";
import { packFileOf, type PackFile } from "../found.ts";
import { hostClient, type HostClient } from "../host-api.ts";
import { codeFor, Mounts } from "../mounts.ts";
import { batches, Observer } from "../observer.ts";
import { serveParent, type FrameEnd } from "../protocol/frame-end.ts";
import { failureText } from "../protocol/parent-end.ts";
import { fileKeyOf, hasCode, HELLO, SANDBOX_VERSION, type AskSink, type ComponentCode, type ErrorReason, type FrameModes, type Level, type Part, type Scheme } from "../protocol/messages.ts";
import { Settling } from "../settling.ts";
import { frameUse } from "../use.ts";
import { compile } from "./compile.ts";
import { Components } from "./components.ts";
import { FrameFonts } from "./frame-fonts.ts";
import { loadComponent } from "./load.ts";
import { temmlMath } from "../math.ts";
import { narrowed, networkPolicy } from "./narrow.ts";
import { withSource } from "./source.ts";
import { SizeReports } from "./size-reports.ts";
import { applyType } from "./root-type.ts";
import { reportUncaught } from "./uncaught.ts";
import { naturalSize, USE_FRAME, useBoxIn } from "./use-layout.ts";
import { parentAsks } from "./parent-asks.ts";
import { ParentExpansion } from "./parent-expansion.ts";
import { followReaderActions } from "./reader-actions.ts";

/** The level this document is for, from its root: a strict document stays strict whatever its parent says. */
const own: Level = document.documentElement.dataset.compmdFrame === "permissive" ? "permissive" : "strict";

/**
 * WebRTC isn't covered by a content security policy (docs/running-components-in-the-sandbox.md, threat model): its
 * constructors go first.
 */
for (const name of ["RTCPeerConnection", "webkitRTCPeerConnection", "RTCDataChannel", "RTCIceCandidate", "RTCSessionDescription", "RTCRtpSender", "RTCRtpReceiver", "RTCRtpTransceiver"]) {
  Object.defineProperty(globalThis, name, { value: undefined, writable: false, configurable: false });
}

/** Math typeset by Temml, which loads the first time a page has math. */
const math = temmlMath();

/** Each component's stylesheet, adopted by the frame's document. */
const sheets = new Map<string, CSSStyleSheet>();

function adopt(component: string, css: string | undefined): void {
  const old = sheets.get(component);
  sheets.delete(component);
  let next = document.adoptedStyleSheets.filter((sheet) => sheet !== old);
  if (css !== undefined) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    sheets.set(component, sheet);
    next = [...next, sheet];
  }
  document.adoptedStyleSheets = next;
}

/**
 * Adds the second policy to the document's head, after the first, with `strict.html` next to this document, and the
 * frames' own source, when the host named one, beside the network's `'self'`.
 */
function narrow(network: string): void {
  const first = document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')?.content ?? "";
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  const own = withSource(network, document.documentElement.dataset.compmdSource);
  meta.content = narrowed(first, own, new URL("strict.html", location.href).href);
  document.head.append(meta);
}

/** The host's stylesheets, as links the frame's policy allows from its own origin. */
function styles(urls: readonly string[]): void {
  for (const old of document.querySelectorAll("link[data-compmd-style]")) old.remove();
  for (const url of urls) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    link.dataset.compmdStyle = "";
    document.head.append(link);
  }
}

/**
 * A link a reader clicked goes to the parent, which decides what opens; a component may not navigate (spec §15). A
 * link to a place in the page (a footnote) goes there; one to a passage of the text (`#:~:text=`) is the parent's, and
 * a press on it leaves the focus where it is, as an editor's selection needs.
 */
function forwardLinks(parent: FrameEnd): void {
  const linkOf = (target: EventTarget | null) => (target instanceof Element ? target.closest("a[href]") : null);
  const inPage = (href: string) => href.startsWith("#") && !href.includes(":~:text=");
  document.addEventListener("mousedown", (event) => {
    if (linkOf(event.target)?.getAttribute("href")?.includes(":~:text=")) event.preventDefault();
  });
  document.addEventListener("click", (event) => {
    const href = linkOf(event.target)?.getAttribute("href");
    if (href === undefined || href === null || inPage(href)) return;
    event.preventDefault();
    if (event.isTrusted) parent.link(href);
  });
}

/** A page frame's content's size, for its parent to set on the frame. */
function contentSize(body: HTMLElement): { width: number; height: number } {
  // `scrollHeight` is rounded, so a body 282.4px high would get a frame of 282 and a scrollbar: its box, rounded up,
  // is what the frame needs.
  const box = body.getBoundingClientRect();
  return { width: Math.max(body.scrollWidth, Math.ceil(box.width)), height: Math.max(body.scrollHeight, Math.ceil(box.height)) };
}

/**
 * Reports the frame's size each time it changes: a use frame's component's natural size, which its parent gives the
 * use's box, or a page frame's content's size, for its parent to size the frame. A browser may not render a frame it
 * doesn't show (below the fold, or too small to see), and a ResizeObserver reports only when the frame renders, so a
 * change of its content while it isn't shown would never be reported: a MutationObserver reports those, since
 * measuring lays the frame out whether it renders or not, and the parent's `box` does when the box changed.
 */
function reportSize(parent: FrameEnd): (inside?: number) => void {
  const root = document.documentElement;
  const body = document.body;
  const part = document.getElementById("part");
  const reports = new SizeReports();
  /** The width of the use's box's inside, as the page last said (`box`). */
  let given: number | undefined;
  const report = (changed: boolean) => {
    const measured = part && root.classList.contains(USE_FRAME) ? naturalSize(root, part, given) : contentSize(body);
    const size = reports.next(measured, changed);
    if (size) parent.size(size.width, size.height);
  };
  const sizes = new ResizeObserver(() => {
    report(false);
  });
  sizes.observe(body);
  // What the component drew, whose size may change with nothing added or removed (an image that loads).
  const watch = () => {
    for (const drawn of (part && useBoxIn(part))?.children ?? []) sizes.observe(drawn);
    report(true);
  };
  new MutationObserver(watch).observe(body, { subtree: true, childList: true, attributes: true, characterData: true });
  // The page says its box's width each time the box changes, the frame's own resizes too, and the frame measures again
  // each time it settles: only a new width is a change (content changes are the observer's), to the 64th of a pixel CSS
  // lays out in (a scaled page's width wobbles below it).
  return (inside?: number) => {
    const width = inside === undefined ? undefined : Math.round(inside * 64) / 64;
    const changed = width !== undefined && width !== given;
    given = width ?? given;
    report(changed);
  };
}

/**
 * `port`, for a page frame's renderer, which posts its components' fallbacks up itself: the frame's observer records each
 * as it goes.
 */
function recordingFallbacks(port: MessagePort, observer: Observer): RenderPort {
  return {
    postMessage: (message) => {
      const { type, reason, component, message: text } = message as { type?: unknown; reason?: unknown; component?: unknown; message?: unknown };
      if (type === "error" && typeof component === "string" && (reason === "missing" || reason === "threw")) observer.fallback(component, reason, typeof text === "string" ? text : "");
      port.postMessage(message);
    },
    addEventListener: (type, listener) => {
      port.addEventListener(type, listener);
    },
    removeEventListener: (type, listener) => {
      port.removeEventListener(type, listener);
    },
    start: () => {
      port.start();
    },
  };
}

/**
 * A page frame's images: it has no network, so its parent gives each image's file, and the page shows it from a
 * `blob:` URL, which the frame's policy allows. One the parent gave is asked for once; one it didn't, again when the
 * page shows it again, since it may have been fixed; one whose file changed (`fresh`), again.
 */
function imagesFrom(parent: FrameEnd): ImageSource {
  const shown = new Map<string, ReturnType<ImageSource>>();
  return (src, fresh = false) => {
    if (fresh) {
      const kept = shown.get(src);
      shown.delete(src);
      void kept?.then((url) => {
        if (typeof url === "string") URL.revokeObjectURL(url);
      });
    }
    let url = shown.get(src);
    if (!url) {
      url = parent.image(src).then((file) => {
        if (file instanceof Blob) return URL.createObjectURL(file);
        // Refused, or none: asked for again when the page shows it again, or once its origin is allowed.
        shown.delete(src);
        return file;
      });
      shown.set(src, url);
    }
    return url;
  };
}

/**
 * A page frame's fonts of the document's own (spec §9.4): their files come from the parent as images do, which gives
 * only the files of the trees it sent; one it can't give shows the font's fallback.
 */
function fontsFrom(images: ImageSource): FontSource {
  return async (src) => {
    const url = await images(src);
    return typeof url === "string" ? url : undefined;
  };
}

/** Runs the frame on `port`, its asks going to `asks` (the compile frame's parent gives no key: it never asks). */
function runFrame(port: MessagePort, asks: AskSink | undefined): void {
  let level: Level = "strict";
  let components: readonly ComponentCode[] = [];
  /** The host's stylesheets, which this frame's nested frames get too. */
  let stylesheets: readonly string[] = [];
  /** The document's own fonts the box's type names, declared from the files the parent sends. */
  const frameFonts = new FrameFonts(document);
  // Every callback below runs on a message, after `parent` is set at the end.
  /**
   * Code blocks highlighted by the host's page, which the frame asks for each block's tokens: it loads no highlighter
   * (docs/host-highlighter.md). A nested frame's requests go up the same way, as this frame's own.
   */
  const highlight = (code: string, language: string) => parent.highlight(code, language);
  /** The components' code loading, which a frame waits for before it has drawn. */
  let loading: Promise<void> = Promise.resolve();
  /** The frame's size, reported again before it says it settled. */
  let sizeNow: (inside?: number) => void = () => undefined;
  /** When the frame has settled after what its parent sent: then its size, and `settled` with how much it took. */
  const settling = new Settling(
    {
      drawn: () => Promise.all([loading, region?.drawn(), page?.drawn()]),
      frames: () => mounts.frames(),
      root: () => document.body,
      layOut: () => measureZoomViews(document),
    },
    () => {
      sizeNow();
      parent.settled(parent.seen);
    },
  );
  const moved = () => {
    settling.changed();
  };
  /** What passes in this frame, reported to the parent in batches once it asks (docs/devtools.md, decision 6). */
  const reports = batches((events) => {
    parent.observed(events);
  });
  const observer = new Observer(reports.sink);
  /** A component of this frame shows its fallback, its use named when it has one; a nested frame's are passed up as they come. */
  const report = (name: string, reason: ErrorReason, message: string, use?: string) => {
    observer.fallback(name, reason, message);
    parent.error(reason, message, name, use);
  };
  const loaded = new Components({
    load: loadComponent,
    adopt,
    report,
    observer,
  });
  const strictUrl = new URL("strict.html", location.href).href;
  /**
   * Why this frame's uses may not save, as its parent last said (`mode`); the frame works out the rest. Until `mode`
   * comes they don't: a parent that doesn't know `mode` writes no state files.
   */
  let frameModes: FrameModes = { reason: "no-writer" };
  /** What tells each of this frame's own frames why its uses may not save, while it is on the page. */
  const modeSenders = new Set<(modes: FrameModes) => void>();
  /** The frame's writer: its uses' saves go to the parent, which checks each one again and writes it. */
  const stateFiles: StateFiles = {
    write: (param, contents, component) => parent.save(component, param, contents),
    viewReason: (component) => frameModes.reason ?? frameModes.reasons?.[component],
  };
  /** Each use's mode, for the host's developer tools (docs/component-state.md, decision 14). */
  const onMode = ({ component, use, reason }: ModeReport) => {
    observer.mode(component, reason, use);
  };
  const mounts = new Mounts({
    here: own,
    inline: loaded.mounts,
    frame: (target, node, inputs, component, fallback, expand) => {
      let failed: (message: string, reason: "threw" | "failed") => void = () => undefined;
      const frame = frameUse(target, {
        url: strictUrl,
        level: "strict",
        code: codeFor(components, "strict"),
        node,
        inputs,
        fallback,
        ...(component.example === undefined ? {} : { example: component.example }),
        styles: stylesheets,
        schemes,
        ...(packsAt === undefined ? {} : { packs: packsAt }),
        highlight,
        // A permissive use's part came with its strict children's files too.
        files: (params) => Promise.resolve(Object.fromEntries(params.map((param) => [fileKeyOf(param), givenFile(param)]))),
        open: (param, how) => {
          parent.open(param, how);
        },
        expand,
        // Its saves, checked here against its node and its reader's actions, go on to this frame's parent, which
        // checks them again against what it sent this frame (docs/component-state.md, decision 12).
        save: (name, param, contents) => parent.save(name, param, contents),
        acted: () => {
          parent.acted();
        },
        modes: frameModes,
        ping: { every: 1000, timeout: 5000 },
        observer,
        moved,
        on: {
          set: ({ input, value }) => {
            parent.set(input, value);
          },
          link: ({ url }) => {
            parent.link(url);
          },
          error: ({ reason, component: name, message, use }) => {
            parent.error(reason, message, name ?? component.name, use);
          },
          recovered: ({ component: name, use }) => {
            parent.recovered(name, use);
          },
          failed: (failure) => {
            failed(`its frame ${failureText(failure, strictUrl)}`, failure.reason === "unloaded" ? "failed" : "threw");
          },
        },
      });
      const sendMode = (modes: FrameModes) => {
        frame.mode(modes);
      };
      modeSenders.add(sendMode);
      return {
        update: (next, nextInputs) => {
          frame.update(next, nextInputs);
        },
        destroy: () => {
          modeSenders.delete(sendMode);
          frame.destroy();
        },
        code: (next) => {
          frame.code(codeFor(next, "strict"));
        },
        theme: (tokens) => {
          frame.theme(tokens);
        },
        styles: (urls) => {
          frame.styles(urls);
        },
        scheme: (scheme) => {
          frame.scheme(scheme);
        },
        restyle: () => {
          frame.restyle();
        },
        expanded: (on) => {
          frame.expanded(on);
        },
        failed: (listener) => {
          failed = listener;
        },
        settled: () => frame.settled(),
      };
    },
    report,
  });
  /** What a permissive frame's components get as `host`, when the parent gives it, before the first part. */
  let host: HostClient | undefined;
  /** The host's own URL schemes, which the parent gives with the level: the links and images this frame renders may use them. */
  let schemes: readonly string[] = [];
  /** Where the host serves the packs' files, which the parent gives with the level; and a pack's file under it. */
  let packsAt: string | undefined;
  let packs: { packFile: PackFile } | Record<string, never> = {};
  /** What the frame renders: one use (`part`), or the page (frame mode). */
  let region: Region | undefined;
  let page: Page | undefined;
  /** A use frame's errors nothing caught, once it renders its use. */
  let uncaught: { updated(): void } | undefined;
  /** The answers for the file params of a use frame's part, which came with it, by `fileKeyOf`. */
  let partFiles: Readonly<Record<string, FileAnswer>> = {};
  /** The answer the part came with for `param`; a file it wasn't given can't be had. */
  const givenFile = (param: FileParam): FileAnswer => partFiles[fileKeyOf(param)] ?? { unavailable: "missing" };
  /** Whether a component's uses print their fallback, as the code the parent sent says (spec §7.3, §14). */
  const printsFallback = (name: string) => components.some((component) => component.name === name && component.print === "fallback");
  /** A part's components expand the use's box, which is the parent's (spec §7.4). */
  const expansion = new ParentExpansion((on) => {
    parent.expand(on);
  });
  /** The region a part renders in: with the components of the example its use is in, if it is in one (spec §7.8). */
  const regionFor = (target: HTMLElement, example: number | undefined): Region =>
    createRegion(target, {
      part: true,
      printsFallback,
      components: example === undefined ? mounts.mounts : (mounts.examples[example] ??= {}),
      math,
      highlight,
      onSet: (input, value) => {
        parent.set(input, value);
      },
      onError: (error) => {
        if ("component" in error) report(error.component, error.reason, fallbackMessage(error), error.use);
      },
      onRecovered: ({ component, use }) => {
        parent.recovered(component, use);
      },
      onLayout: moved,
      ownSchemes: schemes,
      // The part's files came with it: the frame asks for none (docs/files-in-the-sandbox.md, decision 6).
      files: (param) => Promise.resolve(givenFile(param)),
      // A refused file's button asks the parent, which sends the part again with its files once the origin is allowed.
      allowOrigin: (origin) => {
        parent.allowOrigin(origin);
      },
      openFile: (param, how) => {
        parent.open(param, how);
      },
      expansion,
      // A use frame's components ask the parent for a page in the use's box; only the host's page frames one, at once for
      // a permissive use and on the reader's confirmation for a strict one (docs/embeds.md, decision 2).
      openFrame: (url, allow) => {
        parent.frame(url, allow);
      },
      stateFiles,
      onMode,
      ...packs,
      ...(host ? { host } : {}),
    });
  const parent: FrameEnd = serveParent(port, {
    level: (asked, network, given, served) => {
      level = own === "permissive" && asked === "permissive" ? "permissive" : "strict";
      if (own === "permissive") narrow(network ?? networkPolicy([]));
      schemes = given;
      packsAt = served;
      packs = served === undefined ? {} : { packFile: packFileOf(served) };
      // A page frame (frame mode) renders the page through `@compmd/render`'s protocol, on the same port.
      const container = document.getElementById("page");
      const images = imagesFrom(parent);
      if (container) page = serveFrame(recordingFallbacks(port, observer), { container, components: mounts.mounts, examples: mounts.examples, math, highlight, images, fonts: fontsFrom(images), allowOrigin: (origin) => {
            parent.allowOrigin(origin);
          }, files: (param) => parent.file(param), openFile: (param, how) => {
            parent.open(param, how);
          }, onLayout: moved, ownSchemes: schemes, ...packs, printsFallback, stateFiles, onMode }).page;
    },
    code: async (next) => {
      components = next;
      const loadingNow = loaded.set(next.filter(hasCode).filter((component) => component.level === level));
      loading = loadingNow;
      mounts.set(next);
      await loadingNow;
    },
    part: ({ node, inputs, example, files }: Part) => {
      const target = document.getElementById("part");
      if (!target) return;
      partFiles = files ?? {};
      document.documentElement.classList.add(USE_FRAME);
      region ??= regionFor(target, example);
      // What the use's component throws later (spec §7.4), each message reported again after an update.
      uncaught ??= reportUncaught(window, (message) => {
        parent.uncaught(message);
      });
      uncaught.updated();
      const start = performance.now();
      region.render([node], { inputs });
      // The use's mount has run, with its code once that has loaded (a code change mounts it again before `loading`
      // resolves): the parent puts the drawing in its fallback's place (spec §7.4), its size first, so the text around
      // it moves once.
      void loading.then(() => {
        sizeNow();
        parent.rendered(performance.now() - start);
      });
    },
    styles: (urls) => {
      stylesheets = urls;
      styles(urls);
      mounts.styles(urls);
    },
    scheme: (scheme: Scheme, style?: TypeStyle) => {
      // The box's colour that came with the scheme, on the root before the components read the scheme: each reads its
      // box's type as it takes the scheme, so it draws once, in both.
      if (style) applyType(document, style);
      // The page's scheme, so the frame stays transparent on it, its text in the page's colours, and its components
      // follow it in `context.scheme` (their `prefers-color-scheme` is the reader's, which needn't be the page's).
      document.documentElement.style.colorScheme = scheme;
      region?.scheme();
      page?.scheme();
      mounts.scheme(scheme);
    },
    typeStyle: (style, fonts) => {
      // The document's own fonts the box's type names (spec §9.4), declared here from their files.
      void frameFonts.declare(fonts);
      applyType(document, style);
      region?.restyle();
      page?.restyle();
    },
    lang: (lang) => {
      // The use's box's language in the page (spec §7.4), so the component's `lang` is the box's, as it would be there.
      document.documentElement.lang = lang;
      region?.restyle();
      page?.restyle();
    },
    host: (hostPort) => {
      host = hostClient(hostPort);
    },
    compile,
    observe: (on) => {
      if (on) {
        observer.start();
        return;
      }
      observer.stop();
      reports.clear();
    },
    imagesAllowed: (origin) => {
      page?.imagesAllowed(origin);
      region?.imagesAllowed(origin);
    },
    filesChanged: (files, images) => {
      const changes = { file: (param: FileParam) => files.has(fileKeyOf(param)), image: (src: string) => images.has(src) };
      page?.filesChanged(changes);
      region?.filesChanged(changes);
    },
    box: (width) => {
      sizeNow(width);
    },
    expanded: (on) => {
      expansion.expanded(on);
    },
    mode: (modes) => {
      frameModes = modes;
      for (const send of modeSenders) send(modes);
      region?.remode();
      page?.remode();
    },
    changed: moved,
  }, asks);
  // A use frame's theme (a page frame's is `serveFrame`'s): the tokens on its part, and on its own nested frames.
  port.addEventListener("message", ({ data }: MessageEvent<{ type?: unknown; tokens?: Record<string, string> }>) => {
    if (data.type !== "theme" || !data.tokens) return;
    const target = document.getElementById("part");
    for (const [name, value] of Object.entries(data.tokens)) if (name.startsWith("--compmd-")) target?.style.setProperty(name, value);
    mounts.theme(data.tokens);
  });
  forwardLinks(parent);
  // A reader's click, touch or key press in this frame, which the parent confirms with its own window, lets the saves
  // after it be written (docs/component-state.md, decision 5).
  followReaderActions(document, () => {
    parent.acted();
  });
  sizeNow = reportSize(parent);
}

/**
 * Whether this document is in a sandboxed frame: its origin is opaque. Embedded without `sandbox`, or opened on its own,
 * it would run what its parent sends in the origin that serves it, whatever headers that origin sends or doesn't
 * (docs/running-components-in-the-sandbox.md, decision 10).
 */
const sandboxed = self.origin === "null";

if (sandboxed) {
  /** The parent's hello, once: the frame's port, from the window that made it. */
  addEventListener("message", function hello(event: MessageEvent<{ type?: unknown; version?: unknown; key?: unknown }>) {
    const [port] = event.ports;
    if (event.source !== window.parent || event.data.type !== HELLO || !port) return;
    removeEventListener("message", hello);
    if (event.data.version !== SANDBOX_VERSION) return;
    const { key } = event.data;
    runFrame(port, typeof key === "string" ? parentAsks(window.parent, key) : undefined);
  });
} else {
  console.error(
    `CompMD: this frame document isn't in a sandboxed frame (its origin is ${self.origin}), so it runs nothing. Embed it in an iframe with sandbox="allow-scripts", and serve it with Content-Security-Policy: sandbox allow-scripts.`,
  );
}
