// The component layer: one host-language component node in its outer box, run through the host contract
// (spec §7.4). Its caller renders the slots and the fallback, so a region and an editor's widget can both use it.
import type { ComponentError, ComponentRecovered, Fallback, FileOffer, Mount, MountedComponent, MountContext, Scheme, Slots } from "./contract.ts";
import { offerIn } from "./file-offer.ts";
import { applyBox } from "./box.ts";
import { fitOf, isRtl, sameFit } from "./fit.ts";
import { sameType, typeStyleOf } from "./type-style.ts";
import { languageOf } from "./box-language.ts";
import { controlsOf } from "./control-params.ts";
import { COMPONENT_INSIDE } from "./control-rules.ts";
import { DrawingViewer } from "./drawing-viewer.ts";
import { fileParamsOf, type FileParam, type FileSource } from "./file-params.ts";
import { filesRefusedButton } from "./files-refused.ts";
import type { FileReader, FileReaders } from "./file-readers.ts";
import type { RefusedImages } from "./refused-images.ts";
import { ownParams, type ParentLayout, type Stylesheet } from "./styles.ts";
import { filesKey, useFiles, type UseFiles } from "./use-files.ts";
import type { ExpandedComponent } from "./tree.ts";
import { ComponentExpansion } from "./component-expansion.ts";
import type { ExpansionHost } from "./expansion-host.ts";

export interface ComponentOptions {
  /** The component; without one it shows its fallback, as a component not available here. */
  mount: Mount | undefined;
  /** Each slot's content, rendered by the caller. */
  slots: Slots;
  fallback: Fallback;
  /** The level the component's top heading should have (spec §7.2). */
  headingLevel: number;
  /** The colour scheme the component is shown in (default `light`); `ComponentHandle.scheme` changes it. */
  scheme?: Scheme;
  /** The component changed the input bound to one of its params. */
  onSet(input: string, value: unknown): void;
  /** The component shows its fallback instead: it is missing, it threw, or it failed (W118). */
  onError?(error: ComponentError): void;
  /** The component draws again after a failure that didn't last, with the `use` its `onError` named. */
  onRecovered?(recovered: ComponentRecovered): void;
  /** The component is still drawing, until `work` settles (`context.busy`); without it, its work is waited for by no one. */
  onBusy?(work: Promise<unknown>): void;
  /**
   * Shows the fallback in the box when the component can't run; by default `fallback.element` is placed there. It
   * `lasts` when the component never mounted; otherwise the next update takes the box back, after `hideFallback`.
   */
  showFallback?(box: HTMLElement, lasts: boolean): void;
  /** The box is the component's again, after a failure that didn't last: what `showFallback` made can go. */
  hideFallback?(box: HTMLElement): void;
  host?: unknown;
  /** The document's stylesheet, which the outer box's params are written to; the caller flushes it. */
  stylesheet: Stylesheet;
  /** How the box's parent lays it out (default `block`). */
  parent?: ParentLayout;
  /**
   * Runs the mount later, once the caller has placed the box in the document and flushed the stylesheet, so the
   * component mounts into a box with its styles, its theme and its place; by default it mounts at once.
   */
  later?: (mount: () => void) => void;
  /**
   * Where the files of the use's `file` and `url` params come from (spec §7.4): the use shows its fallback until each
   * is answered. Without it, a file can't be had (W133), and a page's address is given as written.
   */
  files?: FileSource | undefined;
  /** The reader asks to see the files of an origin `files` refused: the button beside the fallback calls it. */
  allowOrigin?: ((origin: string) => void) | undefined;
  /** The page's refused images and uses, by origin: a use whose file was refused asks again once it is allowed. */
  refused?: RefusedImages | undefined;
  /** The page's views that read files: the use asks for its files again when the host says one of them changed. */
  readers?: FileReaders | undefined;
  /** Offers the reader the file of a `file` param of the use (`context.open`), as `how` asks; without it, `open` does nothing. */
  open?: ((param: FileParam, how?: FileOffer) => void) | undefined;
  /**
   * What expands the box when its component asks (`context.expand`): the page around a sandbox's frame. Without it,
   * the box shows over its own window, on a reader's click.
   */
  expansion?: ExpansionHost | undefined;
  /**
   * Shows the page at an address in the use's box when its component asks (`context.frame`), with the features it
   * names; without it, `frame` does nothing.
   */
  frame?: ((url: string, allow: readonly string[]) => void) | undefined;
}

/** The next use's id in this window. */
let nextUse = 0;

/** What changes on an update besides the node: the slots the caller rendered again, and the parent's layout. */
export type ComponentUpdate = Pick<ComponentOptions, "slots"> & Partial<Pick<ComponentOptions, "parent">>;

export interface ComponentHandle {
  /** The outer box (spec §9.2). */
  readonly element: HTMLElement;
  /**
   * The component's `target`, where it draws and its fallback shows: the outer box, or, when the box has controls
   * (spec §9.2), the inside they hold (drawing-viewer.ts).
   */
  readonly target: HTMLElement;
  /** The use's id, unique in its window, which its errors and recovery name. */
  readonly use: string;
  /** Whether the component never mounted, so it shows its fallback for good. */
  readonly failed: boolean;
  update(node: ExpandedComponent, next: ComponentUpdate): void;
  /** The colour scheme changed: the component gets it, and an update with the same params and slots. */
  scheme(scheme: Scheme): void;
  /** Something around the box changed its type (a theme, the frame's root): an update if the type it shows changed. */
  restyle(): void;
  destroy(): void;
}

/**
 * Mounts `node`'s component into a new outer box at the end of `target`. The box gets the common params (§9.2); the
 * component gets its own params, its slots, `set`, `fail`, its fallback, its heading level, its colour scheme, its
 * `fit` and its box's `type`, and owns what is inside the box. A component that fails, or throws while updating, shows its fallback until its next
 * update; one that throws while mounting shows it for good.
 *
 * A block box with `controls` holds them, and the component draws in the inside they hold (`ComponentHandle.target`).
 * Whether it has any is read as it mounts: a node that gains or loses them needs a new mount.
 *
 * @example
 * const chart = mountComponent(widget, node, { mount: drawChart, slots: {}, fallback, headingLevel: 2, onSet, stylesheet });
 * stylesheet.flush();
 * chart.update(nextNode, { slots: {}, fallback });
 * chart.scheme("dark");
 */
export function mountComponent(target: ParentNode & Node, node: ExpandedComponent, options: ComponentOptions): ComponentHandle {
  const document = target.ownerDocument ?? (target as Document);
  const use = `u${String(nextUse++)}`;
  const element = document.createElement(node.type === "componentInline" ? "span" : "div");
  element.classList.add("compmd-component");
  target.appendChild(element);
  const controls = node.type === "componentInline" ? undefined : controlsOf(node.params);
  const labelOf = (next: ExpandedComponent) => (next.type === "componentContainer" ? "" : options.fallback.text);
  const viewer = controls ? new DrawingViewer(element, controls, labelOf(node), COMPONENT_INSIDE) : undefined;
  /** Where the component draws: the box, or the inside its controls hold. */
  const inside = viewer?.inside ?? element;
  let current = node;
  let slots = options.slots;
  let parent = options.parent ?? "block";
  let mounted: MountedComponent | undefined;
  /** The component never mounted. */
  let failed = false;
  /** The fallback is in the box until the next update. */
  let showing = false;
  let updating = false;
  let destroyed = false;
  /** Whether the mount ran: the caller placed the box. */
  let placed = false;
  /** Whether the component mounted and drew; it may have returned nothing to update. */
  let drew = false;
  /** The fallback shows before the component mounted: its files aren't all there, or one can't be had. */
  let waiting = false;
  /** Whether a warning was reported for the fallback showing now, which drawing again recovers from. */
  let reported = false;
  /** The values of the use's file params, for the params they stand for (`filesKey`). */
  let files: { key: string; values: Record<string, unknown> } | undefined;
  /** The params whose files are being asked for. */
  let asking: string | undefined;
  /** The params whose files were refused or can't be had: asked again only when they change, or the origin is allowed. */
  let unanswered: string | undefined;
  /** Whether the fallback is in the box now: `update` may have called `fail`, which TypeScript can't see. */
  const shows = (): boolean => showing;
  /** The component's params: a file param's value is its file once answered. */
  const paramsNow = () => (files ? { ...ownParams(current.params), ...files.values } : ownParams(current.params));
  /** Whether the use's files are answered for its params as they are now, so the component may draw with them. */
  const filesReady = (): boolean => {
    const params = fileParamsOf(current.params);
    return params.length === 0 || files?.key === filesKey(params);
  };
  /** The fit the box's params give, with its direction as it is placed now. */
  const fitNow = () => fitOf(current.params, isRtl(element));
  /** Takes the box's type and language as they are now; whether either changed. */
  const restyled = (): boolean => {
    const type = typeStyleOf(element);
    const lang = languageOf(element);
    if (sameType(type, context.type) && lang === context.lang) return false;
    context.type = type;
    context.lang = lang;
    return true;
  };

  const showFallback = (lasts: boolean) => {
    inside.replaceChildren();
    if (options.showFallback) options.showFallback(inside, lasts);
    else inside.appendChild(options.fallback.element);
  };
  const giveUp = (reason: ComponentError["reason"], error?: unknown) => {
    failed = true;
    mounted = undefined;
    showFallback(true);
    options.onError?.({ component: current.name, use, reason, ...(error === undefined ? {} : { error }) });
  };
  const fallBack = (error: unknown) => {
    if (destroyed || failed || showing) return;
    showing = true;
    reported = true;
    showFallback(false);
    options.onError?.({ component: current.name, use, reason: "threw", error });
  };
  const set = (param: string, value: unknown) => {
    if (destroyed) return;
    if (updating) throw new Error(`${current.name}: set is refused during update`);
    const input = current.params.find((p) => p.key === param && p.breakpoint === null)?.input;
    if (input === undefined) throw new Error(`${current.name}: ${param} isn't bound to an input`);
    options.onSet(input, value);
  };
  /** The box over its own window, once its component first asked for it. */
  let expansion: ComponentExpansion | undefined;
  /** The box showed over the window or went back: the component gets `expanded`, and an update. */
  const tell = (on: boolean) => {
    if (destroyed || context.expanded === on) return;
    context.expanded = on;
    runUpdate();
  };
  const context: MountContext = {
    params: ownParams(current.params),
    slots,
    set,
    fallback: options.fallback,
    headingLevel: options.headingLevel,
    scheme: options.scheme ?? "light",
    fit: fitNow(),
    type: typeStyleOf(element),
    lang: languageOf(element),
    fail: (message) => {
      fallBack(new Error(message));
    },
    busy: (work) => {
      if (!destroyed) options.onBusy?.(work);
    },
    open: (param, how) => {
      const file = fileParamsOf(current.params).find((asked) => asked.key === param && asked.destination === "file");
      if (file && !destroyed) options.open?.(file, offerIn(how));
    },
    expand: (on) => {
      if (destroyed) return;
      if (options.expansion) options.expansion.ask(on, tell);
      else (expansion ??= new ComponentExpansion(element, tell)).ask(on);
    },
    expanded: false,
    frame: (url, allow = []) => {
      if (!destroyed) options.frame?.(url, allow);
    },
    ...(options.host === undefined ? {} : { host: options.host }),
  };
  const runUpdate = () => {
    if (failed || !mounted?.update || !filesReady()) return;
    const recovering = showing && reported;
    if (showing) {
      showing = false;
      reported = false;
      options.hideFallback?.(inside);
      inside.replaceChildren();
    }
    updating = true;
    try {
      mounted.update(paramsNow(), slots);
    } catch (error) {
      fallBack(error);
    } finally {
      updating = false;
    }
    // It has its box back and drew without failing: what its failure listed can go. A later `fail` reports again.
    if (recovering && !shows()) options.onRecovered?.({ component: current.name, use });
  };

  const mount = options.mount;
  const mountNow = () => {
    if (destroyed || !mount) return;
    const recovering = waiting && reported;
    if (waiting) {
      waiting = false;
      reported = false;
      options.hideFallback?.(inside);
      inside.replaceChildren();
    }
    // An update before a later mount: the component mounts with what it gives.
    context.params = paramsNow();
    context.slots = slots;
    // Placed now: its direction, its type and its language are its place's.
    context.fit = fitNow();
    context.type = typeStyleOf(element);
    context.lang = languageOf(element);
    try {
      mounted = mount(inside, context) ?? undefined;
      drew = true;
    } catch (error) {
      giveUp("threw", error);
      return;
    }
    if (recovering) options.onRecovered?.({ component: current.name, use });
  };
  /** What asks for the use's files again once the origin the reader refused is allowed. */
  const retry = {
    retry: () => {
      files = undefined;
      unanswered = undefined;
      if (askFiles() && placed) draw();
    },
  };
  /** What asks for the use's files again when one changed; what the component drew stays until they come. */
  const reader: FileReader = {
    reads: (changes) => fileParamsOf(current.params).some((param) => changes.file(param)),
    reread: () => {
      retry.retry();
    },
  };
  options.readers?.add(reader);
  /** The component draws with its files as they are now: it mounts, or updates. */
  const draw = () => {
    if (failed) return;
    if (drew) runUpdate();
    else mountNow();
  };
  /** The fallback, for a file refused (with a way to allow its origin) or one that can't be had (W133). */
  const filesFallback = (outcome: Exclude<UseFiles, { values: unknown }>) => {
    if (drew) showing = true;
    else waiting = true;
    showFallback(false);
    if ("refused" in outcome) {
      options.refused?.add(outcome.refused, retry);
      if (options.allowOrigin) inside.append(filesRefusedButton(document, outcome.refused, options.allowOrigin));
      return;
    }
    reported = true;
    options.onError?.({ component: current.name, use, reason: "file", param: outcome.unavailable.param, why: outcome.unavailable.why });
  };
  /**
   * Whether the use's files are answered for its params as they are now; when they aren't, asks for them, and draws
   * once they come, or shows the fallback. What the component drew stays meanwhile.
   */
  const askFiles = (): boolean => {
    if (filesReady()) return true;
    const params = fileParamsOf(current.params);
    const key = filesKey(params);
    if (asking === key || unanswered === key) return false;
    asking = key;
    const answered = useFiles(params, options.files, current.name).then((outcome) => {
      if (destroyed || asking !== key) return;
      asking = undefined;
      options.refused?.remove(retry);
      if (!("values" in outcome)) {
        files = undefined;
        unanswered = key;
        filesFallback(outcome);
        return;
      }
      files = { key, values: outcome.values };
      if (placed) draw();
    });
    // A use waiting for its files hasn't drawn yet: whoever waits for the page waits for them (spec §7.4).
    options.onBusy?.(answered);
    return false;
  };

  applyBox(element, current.params, parent, options.stylesheet);
  if (!mount) giveUp("missing");
  else {
    const run = () => {
      if (destroyed) return;
      placed = true;
      if (askFiles()) {
        mountNow();
        return;
      }
      if (!waiting && !drew) {
        waiting = true;
        showFallback(false);
      }
    };
    if (options.later) options.later(run);
    else run();
  }

  return {
    element,
    target: inside,
    use,
    get failed() {
      return failed;
    },
    update(next, { slots: nextSlots, parent: nextParent }) {
      current = next;
      slots = nextSlots;
      parent = nextParent ?? parent;
      applyBox(element, next.params, parent, options.stylesheet);
      viewer?.update(controlsOf(next.params), labelOf(next));
      const fit = fitNow();
      if (!sameFit(fit, context.fit)) context.fit = fit;
      if (askFiles() && placed) draw();
      // The box's new params are flushed after the render that updates it: its type is read then, and an update
      // follows when it changed.
      queueMicrotask(() => {
        if (!destroyed && restyled()) runUpdate();
      });
    },
    scheme(next) {
      if (next === context.scheme) return;
      context.scheme = next;
      restyled();
      runUpdate();
    },
    restyle() {
      if (restyled()) runUpdate();
    },
    destroy() {
      destroyed = true;
      options.refused?.remove(retry);
      options.readers?.remove(reader);
      options.expansion?.forget(tell);
      expansion?.destroy();
      try {
        mounted?.destroy?.();
      } catch (error) {
        options.onError?.({ component: current.name, reason: "threw", error });
      }
      viewer?.destroy();
      options.stylesheet.forget(element);
      element.remove();
    },
  };
}
