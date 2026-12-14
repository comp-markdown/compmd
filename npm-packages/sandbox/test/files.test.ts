// A use's files (spec §7.4, docs/files-in-the-sandbox.md), in both page modes, in Chrome and WebKit: the host's page
// gets each one and gives it to the use's frame; one it can't have shows the fallback with W133; a remote one is asked
// about, refused shows a button, allowed draws; one that changed is given again; and `open` offers the file after a
// reader's click.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedParam, ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createSandbox, type DocumentFileSource, type OriginAnswer, type SandboxOptions, type UseFrame, type View, type ViewEvents } from "../src/index.ts";
import { fileKeyOf } from "../src/protocol/messages.ts";
import { clickIn } from "./click-in.ts";
import { allowed, frames, memoryAnswers, probe, probeCode, tagged } from "./harness.ts";

const views: View[] = [];
const areas: HTMLElement[] = [];
const framesMade: UseFrame[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
  for (const frame of framesMade.splice(0)) frame.destroy();
  vi.restoreAllMocks();
});

const MODES = ["frame", "host"] as const;

/** Where the document is, for its relative destinations. */
const FOLDER = new URL("/test/fixtures/", location.href).href;
const resolve = (destination: string) => new URL(destination, FOLDER).href;

/** The text of the host's tab as it is now, which a test changes as a writer saving it would. */
let storedTab = "tab";
afterEach(() => {
  storedTab = "tab";
});

/** The host's own files, under `stored/`: a tab of three bytes, which nothing serves. */
const stored: DocumentFileSource = (url) => Promise.resolve(url === resolve("stored/tab.gp5") ? new Blob([storedTab]) : undefined);

/**
 * `reader`, a strict component that sets its result to what its `src` is (a `File` by its name, type and text, or the
 * value as it is) and draws "Open", which offers its file when clicked, and "View", which asks for it to be viewed.
 */
const reader: HostComponent = {
  name: "reader",
  language: "js",
  code: `export default function mount(target, context) {
  const report = async (params) => {
    await null;
    const src = params.src;
    context.set("result", JSON.stringify(src instanceof File ? { name: src.name, type: src.type, text: await src.text() } : src));
  };
  target.innerHTML = '<span>Open</span> <span data-how="view">View</span>';
  target.addEventListener("click", (event) => context.open("src", event.target.dataset.how));
  void report(context.params);
  return { update: (next) => void report(next) };
}`,
  trust: { level: "strict" },
};

/** `reader`, but asking to offer its file as soon as it has reported it, with no click of its own. */
const eager: HostComponent = { ...reader, code: reader.code.replace("void report(context.params);", 'void report(context.params).then(() => context.open("src"));') };

/** A use of `reader` whose `src` is a file param of `url`, marked as the processor marks it. */
const reading = (url: string, marks: Partial<ExpandedParam> = {}): ExpandedComponent => ({
  type: "componentLeaf",
  name: "reader",
  params: [
    { key: "src", breakpoint: null, value: url, destination: "file", pack: false, read: true, ...marks },
    { key: "result", breakpoint: null, value: "", input: "result" },
  ],
  fallback: [{ type: "text", value: "reader's fallback" }],
});

const doc = (...uses: ExpandedComponent[]): ExpandedRoot => ({ type: "root", children: uses, inputs: { result: { type: "string", value: "" } } });

/** A view of `reader` in `mode`, whose reader answers `answers` in order, with what it reports. */
function open(mode: "frame" | "host", options: Partial<SandboxOptions> = {}, ...answers: OriginAnswer[]) {
  return openWith(reader, mode, options, ...answers);
}

/** `open`, with `component` as `reader`. */
function openWith(component: HostComponent, mode: "frame" | "host", options: Partial<SandboxOptions> = {}, ...answers: OriginAnswer[]) {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "300px";
  areas.push(area);
  const asked: string[] = [];
  const ask = (origin: string) => {
    asked.push(origin);
    return Promise.resolve(answers.shift() ?? "deny");
  };
  const view = createSandbox({ base: frames, page: mode, origins: { ask, answers: memoryAnswers() }, ...options }).open(area, { components: [component], resolve, files: stored });
  views.push(view);
  const values: unknown[] = [];
  const errors: ViewEvents["error"][] = [];
  view.on("set", ({ value }) => values.push(JSON.parse(value as string)));
  view.on("error", (event) => errors.push(event));
  /** The frame the use draws in: the page's (frame mode) or the use's own (host mode). */
  const frame = () => page.frameLocator(page.elementLocator(area.querySelector("iframe")!));
  return { area, view, values, errors, asked, frame };
}

/** Clicks once with `click`, a reader's click in the use once the view has settled, and waits until `done`. */
async function clickThenWait(click: () => Promise<void>, done: () => boolean) {
  await click();
  await expect.poll(done, { timeout: 5000 }).toBe(true);
}

describe("a use's files", () => {
  for (const mode of MODES) {
    it(`gives a use the file the host gives or its origin serves, and one not read as its details (${mode} mode)`, async () => {
      const { view, values } = open(mode);
      view.render(doc(reading("stored/tab.gp5"), reading("stored/tab.gp5", { read: false }), reading("square.svg", { accept: ["image/*"] })));
      await expect.poll(() => values.length, { timeout: 10_000 }).toBe(3);
      expect(values).toEqual(
        expect.arrayContaining([
          { name: "tab.gp5", type: "application/x-guitar-pro", text: "tab" },
          { name: "tab.gp5", type: "application/x-guitar-pro", size: 3, modified: null },
          expect.objectContaining({ name: "square.svg", type: "image/svg+xml" }),
        ]),
      );
    });
  }

  for (const mode of MODES) {
    it(`shows the fallback with W133 for a file of another type than accept lists, or over the cap (${mode} mode)`, async () => {
      const { view, values, errors } = open(mode, { fileCap: 2 });
      view.render(doc(reading("stored/tab.gp5", { accept: ["application/pdf"] }), reading("stored/tab.gp5", { key: "other" })));
      await expect.poll(() => errors.length, { timeout: 10_000 }).toBe(2);
      expect(errors.map(({ component, reason, code, message }) => ({ component, reason, code, message }))).toEqual(
        expect.arrayContaining([
          { component: "reader", reason: "file", code: "W133", message: "the file of `src` can't be had: it isn't of a type its `accept` lists" },
          { component: "reader", reason: "file", code: "W133", message: "the file of `other` can't be had: it is larger than the cap for a file read" },
        ]),
      );
      expect(values).toEqual([]);
    });
  }

  for (const mode of MODES) {
    it(`asks about a remote file's origin, shows the fallback with a button when refused, and draws once allowed (${mode} mode)`, async () => {
      const { area, view, values, errors, asked, frame } = open(mode, {}, "deny", "allow");
      view.render(doc(reading(`${allowed}${tagged()}/tab.gp5`)));
      // Host mode asks in the host's page before it frames the use, so the fallback and its button are there. The
      // button shows once the reader has been asked; `clickIn` waits for it to be drawn, which the test page can't see
      // in the page's frame itself.
      await expect.poll(() => asked.length, { timeout: 10_000 }).toBe(1);
      await clickIn((mode === "frame" ? frame() : page.elementLocator(area)).getByRole("button", { name: `Show files from ${new URL(allowed).host}` }));
      await expect.poll(() => values, { timeout: 10_000 }).toEqual([{ name: "tab.gp5", type: "text/plain", text: "probed" }]);
      expect(asked).toEqual([new URL(allowed).origin, new URL(allowed).origin]);
      // Refused isn't a diagnostic.
      expect(errors).toEqual([]);
    });
  }

  for (const mode of MODES) {
    it(`gives a use its file again once the host says it changed, and leaves a use of another file as it is (${mode} mode)`, async () => {
      const { view, values } = open(mode);
      view.render(doc(reading("stored/tab.gp5"), reading("square.svg", { accept: ["image/*"] })));
      await expect.poll(() => values.length, { timeout: 10_000 }).toBe(2);
      storedTab = "tab, saved again";
      view.filesChanged([resolve("stored/tab.gp5")]);
      await expect.poll(() => values.at(-1), { timeout: 10_000 }).toEqual({ name: "tab.gp5", type: "application/x-guitar-pro", text: "tab, saved again" });
      // In host mode the use's box in the host's page asks again too, and updates its frame: the same file, reported again.
      expect(values.filter((value) => (value as { name: string }).name === "square.svg")).toHaveLength(1);
    });
  }

  for (const mode of MODES) {
    it(`offers the file through the host's openFile on a reader's click, with how they asked for it (${mode} mode)`, async () => {
      const opened: [string, string, string | undefined][] = [];
      const { view, values, frame } = open(mode, { openFile: (url, name, how) => opened.push([url, name, how]) });
      view.render(doc(reading("stored/tab.gp5", { read: false })));
      await expect.poll(() => values.length, { timeout: 10_000 }).toBe(1);
      await view.settled();
      await clickThenWait(() => clickIn(frame().getByText("Open")), () => opened.length === 1);
      expect(opened).toEqual([[resolve("stored/tab.gp5"), "tab.gp5", undefined]]);
      await clickThenWait(() => clickIn(frame().getByText("View")), () => opened.length === 2);
      expect(opened.at(-1)).toEqual([resolve("stored/tab.gp5"), "tab.gp5", "view"]);
    });
  }

  for (const mode of MODES) {
    it(`offers no file after a reader's click elsewhere on the page, not in the use (${mode} mode)`, async () => {
      const text = document.body.appendChild(document.createElement("p"));
      text.textContent = "Some of the host's text";
      await page.elementLocator(text).click();
      text.remove();
      const opened: unknown[] = [];
      const { view, values } = openWith(eager, mode, { openFile: (url) => opened.push(url) });
      view.render(doc(reading("stored/tab.gp5", { read: false })));
      await expect.poll(() => values.length, { timeout: 10_000 }).toBe(1);
      // The page still has the reader's click as the use asks, but not in the use's frame.
      expect(navigator.userActivation.isActive).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(opened).toEqual([]);
    });
  }

  it("asks from a permissive frame for a use in its slot whose file was refused, and sends the part again once allowed", async () => {
    const remote = `${allowed}${tagged()}/tab.gp5`;
    const origin = new URL(allowed).origin;
    const inner: ExpandedComponent = { ...reading(remote), name: "inner", params: [reading(remote).params[0]!, { key: "result", breakpoint: null, value: "", input: "inner" }] };
    let allow = false;
    let refusals = 0;
    const asked: string[] = [];
    let resolve: (value: unknown) => void = () => undefined;
    const innerResult = new Promise((done) => (resolve = done));
    const { frame } = probe("permissive", `async (target, { slots }) => { for (const item of slots.default) target.append(item.element); }`, {
      node: { type: "componentContainer", name: "probe", params: [], children: [inner] },
      inputs: { inner: { type: "string", value: "" } },
      extra: [{ name: "inner", level: "permissive", binding: "plain", code: probeCode(`async (target, { params }) => ({ text: await params.src.text() })`) }],
      files: (params) => {
        refusals += allow ? 0 : 1;
        return Promise.resolve(Object.fromEntries(params.map((param) => [fileKeyOf(param), allow ? new File(["tab"], "tab.gp5") : { refused: origin }])));
      },
      allowOrigin: (asking) => asked.push(asking),
      on: {
        set: ({ input, value }) => {
          if (input === "inner") resolve(JSON.parse(value as string));
        },
      },
    });
    framesMade.push(frame);
    // The button shows once the frame has had the refusal; `clickIn` waits for it to be drawn.
    await expect.poll(() => refusals, { timeout: 10_000 }).toBe(1);
    await clickIn(page.frameLocator(page.elementLocator(frame.iframe)).getByRole("button", { name: `Show files from ${new URL(allowed).host}` }));
    await expect.poll(() => asked, { timeout: 5000 }).toEqual([origin]);
    allow = true;
    frame.allowed(origin);
    expect(await innerResult).toEqual({ text: "tab" });
  });

  it("offers a file the host gives as a download of a fresh copy under its name, without openFile (host mode)", async () => {
    const downloads: { name: string; blob: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push({ name: this.download, blob: this.href.startsWith("blob:") });
    });
    const { view, values, frame } = open("host");
    view.render(doc(reading("stored/tab.gp5", { read: false })));
    await expect.poll(() => values.length, { timeout: 10_000 }).toBe(1);
    await view.settled();
    await clickThenWait(() => clickIn(frame().getByText("Open")), () => downloads.length === 1);
    expect(downloads).toEqual([{ name: "tab.gp5", blob: true }]);
  });

  it("views a file the host gives in a new tab, without openFile, rather than downloading it (host mode)", async () => {
    const tabs: string[] = [];
    vi.spyOn(window, "open").mockImplementation((url) => {
      tabs.push(String(url));
      return null;
    });
    const downloads = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const { view, values, frame } = open("host");
    view.render(doc(reading("stored/tab.gp5", { read: false })));
    await expect.poll(() => values.length, { timeout: 10_000 }).toBe(1);
    await view.settled();
    await clickThenWait(() => clickIn(frame().getByText("View")), () => tabs.length === 1);
    expect(tabs).toEqual([expect.stringMatching(/^blob:/)]);
    expect(downloads).not.toHaveBeenCalled();
  });
});
