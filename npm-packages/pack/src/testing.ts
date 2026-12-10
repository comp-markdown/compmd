// `@compmd/pack/testing` (docs/writing-a-pack.md, decision 7): a component run through the host contract as the
// renderer runs it, in a DOM (happy-dom, as `compmd-pack test` gives), with no stubs for the frame's document.

import { mountComponent, Stylesheet, type ExpandedComponent, type ExpansionHost, type Fit, type Mount, type MountedComponent, type Params, type Scheme, type Slots } from "@compmd/render";
import { messageOf } from "./message-of.ts";
import { SETTLED, type MountedDrawing } from "./component.ts";

export interface TestOptions {
  params?: Params;
  /** The fallback's text, the component's text alternative; `Fallback` by default. */
  fallback?: string;
  /** The colour scheme it is shown in; `light` by default. */
  scheme?: Scheme;
  /** The language its box is in, a BCP 47 tag; `en` by default, as a document that says none. */
  lang?: string;
  /**
   * How its drawing sits in its box (`object-fit`, `object-position`), in a left-to-right document; contain, centred,
   * by default. `sized` (false by default) gives the box a `width`, as an author who sizes it does.
   */
  fit?: TestFit;
  /** The params bound to an input, which the component may `set`. */
  inputs?: readonly string[];
  slots?: Slots;
}

/** A component under test. */
export interface TestMount {
  /** Its box: what it drew, or the fallback. */
  readonly target: HTMLElement;
  update(params: Params): void;
  /** The scheme changed: the component gets it, and an update with the same params. */
  setScheme(scheme: Scheme): void;
  /** The box's fit changed: the component gets it, and an update with the same params. */
  setFit(fit: TestFit): void;
  /** The box's language changed: the component gets it, and an update with the same params. */
  setLang(lang: string): void;
  /**
   * Resolves once its draws are done (`@compmd/pack/component`'s) and what it gave `busy` has settled, or at once for
   * one that draws synchronously.
   */
  settled(): Promise<void>;
  /** What it `set`, in order. */
  readonly sets: { param: string; value: unknown }[];
  /** The messages it failed with (`fail`, or a throw in `update`), in order. */
  readonly failures: string[];
  /** What it asked of `expand`, in order: each done at once, as on a reader's click (spec §7.4). */
  readonly expansions: boolean[];
  /** The pages it asked to show in its box (`frame`, spec §7.4), in order, with the features it named. */
  readonly frames: { url: string; allow: readonly string[] }[];
  /** The reader put the expanded box back in its place, by Escape or the back gesture: the component is told. */
  collapse(): void;
  destroy(): void;
}


const PLACES: Record<number, string> = { 0: "start", 0.5: "center", 1: "end" };

/** A fit a test gives: the renderer's, its `sized` optional and false unless given. */
export type TestFit = Omit<Fit, "sized"> & { sized?: boolean };

/**
 * `fit` as the box params a document writes: `object-fit`, and `object-position`, the block position then the inline
 * one; a sized box a `width` of its whole column, which sizes it without changing its width.
 */
const fitParams = (fit: TestFit | undefined): Params =>
  fit ? { "object-fit": fit.mode, "object-position": `${PLACES[fit.y] ?? "center"} ${PLACES[fit.x] ?? "center"}`, ...(fit.sized ? { width: "100%" } : {}) } : {};

/** The leaf a test's params make, each bound to an input of its own name when `inputs` names it, in a box with `fit`. */
function leafOf(params: Params, inputs: readonly string[], fit?: TestFit): ExpandedComponent {
  return {
    type: "componentLeaf",
    name: "component",
    params: Object.entries({ ...params, ...fitParams(fit) }).map(([key, value]) => ({ key, breakpoint: null, value, ...(inputs.includes(key) ? { input: key } : {}) })),
    fallback: [],
  };
}

/**
 * Mounts `component` in the document, as the renderer does: a failure shows the fallback until the next update.
 *
 * @example
 * const chart = mountForTest(mermaid, { params: { code: "graph LR; A --> B", theme: "auto" }, scheme: "dark" });
 * await chart.settled();
 * expect(chart.target.querySelector("svg")).not.toBeNull();
 */
export function mountForTest(component: Mount, options: TestOptions = {}): TestMount {
  const inputs = options.inputs ?? [];
  const slots = options.slots ?? {};
  const stylesheet = new Stylesheet(document);
  const holder = document.body.appendChild(document.createElement("div"));
  // The document's language, as the renderer sets it where it renders one.
  if (options.lang !== undefined) holder.lang = options.lang;
  const sets: TestMount["sets"] = [];
  const failures: string[] = [];
  /** What the component said it was drawing (`busy`). */
  const drawing: Promise<unknown>[] = [];
  let mounted: MountedComponent | undefined;
  const watched: Mount = (target, context) => {
    mounted = component(target, context) ?? undefined;
    return mounted;
  };
  const fallback = Object.assign(document.createElement("span"), { textContent: options.fallback ?? "Fallback" });
  let params = options.params ?? {};
  let fit = options.fit;
  const expansions: boolean[] = [];
  /** What tells the component its box went over the window or back, once it asked. */
  let tell: ((expanded: boolean) => void) | undefined;
  const expansion: ExpansionHost = {
    ask: (on, told) => {
      expansions.push(on);
      tell = told;
      told(on);
    },
    forget: (told) => {
      if (tell === told) tell = undefined;
    },
  };
  const frames: TestMount["frames"] = [];
  const handle = mountComponent(holder, leafOf(params, inputs, fit), {
    expansion,
    frame: (url, allow) => frames.push({ url, allow }),
    mount: watched,
    slots,
    fallback: { text: fallback.textContent, element: fallback },
    headingLevel: 2,
    scheme: options.scheme ?? "light",
    onSet: (param, value) => sets.push({ param, value }),
    onError: ({ error }) => failures.push(messageOf(error)),
    onBusy: (work) => drawing.push(work.catch(() => undefined)),
    stylesheet,
  });
  return {
    target: handle.element,
    update(next) {
      params = next;
      handle.update(leafOf(params, inputs, fit), { slots });
    },
    setScheme(scheme) {
      handle.scheme(scheme);
    },
    setFit(next) {
      fit = next;
      handle.update(leafOf(params, inputs, fit), { slots });
    },
    setLang(lang) {
      holder.lang = lang;
      handle.restyle();
    },
    async settled() {
      if (mounted && SETTLED in mounted) await (mounted as MountedDrawing)[SETTLED]();
      await Promise.all(drawing);
    },
    sets,
    failures,
    expansions,
    frames,
    collapse() {
      tell?.(false);
    },
    destroy() {
      handle.destroy();
      holder.remove();
      stylesheet.remove();
    },
  };
}
