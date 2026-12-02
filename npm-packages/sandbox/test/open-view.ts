// A `View` opened as a host opens one, for the tests of views: its component `label` shows its `label` param and sets
// the input bound to its `result` param to it, when it mounts and on each update.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent } from "@compmd/render";
import { createSandbox, type SandboxOptions, type View, type ViewEvents } from "../src/index.ts";
import { frames } from "./harness.ts";

/** The views opened so far, and their areas: a test that opens a view itself adds it, one that destroys it removes it. */
export const views: View[] = [];
export const areas: HTMLElement[] = [];

/** Destroys the views opened so far and removes their areas: each test file calls it after each test. */
export function closeViews(): void {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
}

/**
 * `label`'s code, with `prefix` before what it shows. It sets its input after an update, not in it: a renderer refuses
 * `set` while it updates a component.
 */
export const labelCode = (prefix = "") => `export default function mount(target, { params, set }) {
  const show = (next) => { target.textContent = ${JSON.stringify(prefix)} + next.label; queueMicrotask(() => set("result", JSON.stringify(${JSON.stringify(prefix)} + next.label))); };
  show(params);
  return { update: (next) => show(next) };
}`;

export const label = (prefix = ""): HostComponent => ({ name: "label", language: "js", code: labelCode(prefix), trust: { level: "strict" } });

/** A use of `label` showing `text`, its result bound to the input `result`. */
export const use = (text: string): ExpandedComponent => ({
  type: "componentLeaf",
  name: "label",
  params: [
    { key: "label", breakpoint: null, value: text },
    { key: "result", breakpoint: null, value: "", input: "result" },
  ],
  fallback: [{ type: "text", value: "label's fallback" }],
});

export const RESULT = { result: { type: "string" as const, value: "" } };

/** A view of `components` in `mode`, with what it reports, and a way to wait for an event. */
export function open(mode: "frame" | "host", components: HostComponent[] = [label()], options: Partial<SandboxOptions> = {}) {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "300px";
  areas.push(area);
  const view = createSandbox({ base: frames, page: mode, ...options }).open(area, { components });
  views.push(view);
  const events: { [T in keyof ViewEvents]: ViewEvents[T][] } = { set: [], exampleSet: [], link: [], error: [], recovered: [], uncaught: [], refusedStyle: [], rendered: [], loaded: [], pointed: [], layout: [], settled: [] };
  const waiting: (() => void)[] = [];
  for (const type of ["set", "exampleSet", "link", "error", "recovered", "uncaught", "rendered", "loaded", "layout", "settled"] as const) {
    view.on(type, (event) => {
      (events[type] as unknown[]).push(event);
      for (const check of waiting) check();
    });
  }
  /** Resolves once `done` holds of the events so far. */
  const until = (done: () => boolean) =>
    new Promise<void>((resolve) => {
      const check = () => {
        if (done()) resolve();
      };
      waiting.push(check);
      check();
    });
  /** The values set so far, parsed. */
  const values = () => events.set.map(({ value }) => JSON.parse(value as string) as unknown);
  return { area, view, events, until, values };
}
