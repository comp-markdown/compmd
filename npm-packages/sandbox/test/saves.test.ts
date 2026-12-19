// A use's state file (spec §7.4, docs/component-state.md), in both page modes, in Chrome and WebKit: a component in a
// frame saves after a reader's click in its box, and the host's page writes it; it is refused before any click, in
// view mode, past the cap; a file not there yet is `null`; a read-only view and a print turn the use to `view`.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedRoot, FileParam, StateFiles } from "@compmd/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createSandbox, type View, type ViewOptions } from "../src/index.ts";
import { clickIn } from "./click-in.ts";
import { frames } from "./harness.ts";

const views: View[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
  vi.unstubAllGlobals();
});

const MODES = ["frame", "host"] as const;

/** Where the document is, for its relative destinations. */
const FOLDER = new URL("/test/fixtures/", location.href).href;
const resolve = (destination: string) => new URL(destination, FOLDER).href;

/**
 * `sketch`, a strict component that reports its mode and its `src` (a file's text, or `null`), again at each update,
 * and draws "Draw", which saves `drawn 1`, `drawn 2`, … and reports whether it was saved or why it was refused.
 */
const sketch: HostComponent = {
  name: "sketch",
  language: "js",
  code: `export default function mount(target, context) {
  let saves = 0;
  const report = async (state) => {
    await null;
    context.set("result", JSON.stringify(state));
  };
  const shown = async (params) => report({ mode: context.mode, src: params.src instanceof Blob ? await params.src.text() : params.src });
  const save = (contents) => context.save("src", new Blob([contents])).then(() => report({ saved: contents }), (error) => report({ refused: error.message }));
  target.innerHTML = "<span>Draw</span>";
  target.addEventListener("click", () => {
    saves += 1;
    void save("drawn " + saves);
  });
  void shown(context.params);
  return { update: (next) => void shown(next) };
}`,
  trust: { level: "strict" },
};

/** `sketch`, but saving as soon as it has reported, after an event of its own, which no reader made. */
const eager: HostComponent = {
  ...sketch,
  code: sketch.code.replace("void shown(context.params);", 'void shown(context.params).then(() => { target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return save("eager"); });'),
};

/** A use of `sketch` whose `src` is the writable file param of `url`, marked as the processor marks it. */
const drawing = (url = "plans/garden.excalidraw"): ExpandedComponent => ({
  type: "componentLeaf",
  name: "sketch",
  params: [
    { key: "src", breakpoint: null, value: url, destination: "file", pack: false, read: true, write: true, accept: [".excalidraw"] },
    { key: "result", breakpoint: null, value: "", input: "result" },
  ],
  fallback: [{ type: "text", value: "Garden plan" }],
});

const doc = (...uses: ExpandedComponent[]): ExpandedRoot => ({ type: "root", children: uses, inputs: { result: { type: "string", value: "" } } });

/** The host's writer, which records each save, of at most `cap` bytes. */
function writer(cap?: number) {
  const written: { url: string; text: Promise<string>; component: string }[] = [];
  const stateFiles: StateFiles = {
    write: (param: FileParam, contents: Blob, component: string) => {
      written.push({ url: param.url, text: contents.text(), component });
      return Promise.resolve();
    },
    ...(cap === undefined ? {} : { cap: () => cap }),
  };
  return { stateFiles, texts: () => Promise.all(written.map(async ({ url, text, component }) => ({ url, text: await text, component }))), written };
}

/** A view of `component` in `mode`, with what it reports. */
function open(mode: "frame" | "host", options: Partial<ViewOptions> = {}, component = sketch) {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "300px";
  areas.push(area);
  const view = createSandbox({ base: frames, page: mode }).open(area, { components: [component], resolve, ...options });
  views.push(view);
  const reports: unknown[] = [];
  view.on("set", ({ value }) => reports.push(JSON.parse(value as string)));
  /** The frame the use draws in: the page's (frame mode) or the use's own (host mode). */
  const frame = () => page.frameLocator(page.elementLocator(area.querySelector("iframe")!));
  return { view, reports, frame };
}

describe("a use's state file", () => {
  for (const mode of MODES) {
    it(`gives a file not there yet as null, in edit, and writes a save after a reader's click in the use (${mode} mode)`, async () => {
      const { stateFiles, texts } = writer();
      const { view, reports, frame } = open(mode, { stateFiles });
      view.render(doc(drawing()));
      await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "edit", src: null }]);
      await view.settled();
      await clickIn(frame().getByText("Draw"));
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ saved: "drawn 1" });
      expect(await texts()).toEqual([{ url: "plans/garden.excalidraw", text: "drawn 1", component: "sketch" }]);
    });
  }

  for (const mode of MODES) {
    it(`refuses a save before a reader's click, an event of the component's own counting for nothing (${mode} mode)`, async () => {
      const { stateFiles, written } = writer();
      const { view, reports } = open(mode, { stateFiles }, eager);
      view.render(doc(drawing()));
      await expect.poll(() => reports.at(-1), { timeout: 10_000 }).toEqual({ refused: "sketch: the save to src is refused: the reader hasn't clicked, touched or pressed a key in its box yet" });
      expect(written).toEqual([]);
    });
  }

  for (const mode of MODES) {
    it(`is in view without a writer, and refuses a save after a click (${mode} mode)`, async () => {
      const { view, reports, frame } = open(mode);
      view.render(doc(drawing()));
      await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "view", src: null }]);
      await view.settled();
      await clickIn(frame().getByText("Draw"));
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ refused: "sketch: the save to src is refused: the use is in view mode" });
    });
  }

  for (const mode of MODES) {
    it(`refuses a save past the host's cap (${mode} mode)`, async () => {
      const { stateFiles, written } = writer(4);
      const { view, reports, frame } = open(mode, { stateFiles });
      view.render(doc(drawing()));
      await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "edit", src: null }]);
      await view.settled();
      await clickIn(frame().getByText("Draw"));
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ refused: "sketch: the save to src is refused: its contents are 7 bytes, more than the cap of 4" });
      expect(written).toEqual([]);
    });
  }

  for (const mode of MODES) {
    it(`turns to view in a read-only view, refusing saves, and back to edit (${mode} mode)`, async () => {
      const { stateFiles, texts } = writer();
      const { view, reports, frame } = open(mode, { stateFiles });
      view.render(doc(drawing()));
      await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "edit", src: null }]);
      view.readOnly(true);
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ mode: "view", src: null });
      await view.settled();
      await clickIn(frame().getByText("Draw"));
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ refused: "sketch: the save to src is refused: the use is in view mode" });
      view.readOnly(false);
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ mode: "edit", src: null });
      await view.settled();
      await clickIn(frame().getByText("Draw"));
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ saved: "drawn 2" });
      expect(await texts()).toEqual([{ url: "plans/garden.excalidraw", text: "drawn 2", component: "sketch" }]);
    });
  }

  for (const mode of MODES) {
    it(`is in view for the length of a print, and in edit after (${mode} mode)`, async () => {
      const { stateFiles } = writer();
      const { view, reports } = open(mode, { stateFiles });
      view.render(doc(drawing()));
      await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "edit", src: null }]);
      const printed: unknown[] = [];
      vi.stubGlobal("print", () => printed.push(reports.at(-1)));
      await view.print();
      expect(printed).toEqual([{ mode: "view", src: null }]);
      await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ mode: "edit", src: null });
    });
  }

  it("asks the writer again when the host says its answers changed (host mode)", async () => {
    let own = false;
    const stateFiles: StateFiles = { write: () => Promise.resolve(), viewReason: () => (own ? undefined : "not-own") };
    const { view, reports } = open("host", { stateFiles });
    view.render(doc(drawing()));
    await expect.poll(() => reports, { timeout: 10_000 }).toEqual([{ mode: "view", src: null }]);
    own = true;
    view.remode();
    await expect.poll(() => reports.at(-1), { timeout: 5000 }).toEqual({ mode: "edit", src: null });
  });
});
