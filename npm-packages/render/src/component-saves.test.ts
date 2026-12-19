// A use's state file (spec §7.3, §7.4; docs/component-state.md): its mode, its saves and their checks, its file not
// there yet, its own save not sent back, and its reason for `view`.
import { afterEach, describe, expect, it } from "vitest";
import type { ModeReport } from "./component.ts";
import type { Mode, MountContext, Params } from "./contract.ts";
import type { FileAnswer, FileParam, FileSource } from "./file-params.ts";
import { createPage, type PageOptions } from "./page.ts";
import type { StateFiles } from "./state-files.ts";
import type { ExpandedComponent, ExpandedParam, ExpandedRoot } from "./tree.ts";

const SRC: ExpandedParam = { key: "src", breakpoint: null, value: "./garden-plan.excalidraw", destination: "file", accept: [".excalidraw"], write: true };
const sketch = (...params: ExpandedParam[]): ExpandedComponent => ({ type: "componentLeaf", name: "sketch", params, fallback: [{ type: "text", value: "Garden plan" }] });
const tree = (...children: ExpandedComponent[]): ExpandedRoot => ({ type: "root", children });

let root = document.createElement("main");
afterEach(() => {
  root.remove();
});

/** A reader's press in `element`, as the browser makes one: its own events are trusted, code's never are. */
function press(element: Element): void {
  const event = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(event, "isTrusted", { value: true });
  element.dispatchEvent(event);
}

/** A writer that records what it writes, and holds each write until `finish` when `held`. */
function writer(marks: Partial<StateFiles> = {}, held = false) {
  const written: { url: string; text: Promise<string>; component: string }[] = [];
  const waiting: (() => void)[] = [];
  const stateFiles: StateFiles = {
    write: (param, contents, component) => {
      written.push({ url: param.url, text: contents.text(), component });
      return held ? new Promise<void>((resolve) => waiting.push(resolve)) : Promise.resolve();
    },
    ...marks,
  };
  return {
    stateFiles,
    written,
    finish: () => {
      for (const resolve of waiting.splice(0)) resolve();
    },
  };
}

/** A source answering `answers` by URL, a file not there being missing. */
const source =
  (answers: Record<string, FileAnswer>): FileSource =>
  (param: FileParam) =>
    Promise.resolve(answers[param.url] ?? { unavailable: "missing" });

/** A page whose `sketch` records its params and modes, and keeps its context. */
function page(options: PageOptions = {}) {
  root = document.body.appendChild(document.createElement("main"));
  const drawn: { params: Params; mode: Mode }[] = [];
  const modes: ModeReport[] = [];
  const errors: unknown[] = [];
  let context: MountContext | undefined;
  let saveInMount: Promise<void> | undefined;
  const shown = createPage(root, {
    components: {
      sketch: (target, given) => {
        context = given;
        drawn.push({ params: given.params, mode: given.mode });
        target.textContent = "drawn";
        saveInMount = given.save("src", new Blob(["in mount"]));
        saveInMount.catch(() => undefined);
        return {
          update: (params) => {
            drawn.push({ params, mode: given.mode });
          },
        };
      },
    },
    onMode: (report) => modes.push(report),
    onError: (error) => errors.push(error),
    files: source({}),
    ...options,
  });
  return {
    shown,
    drawn,
    modes,
    errors,
    context: () => context as MountContext,
    saveInMount: () => saveInMount,
    box: () => root.querySelector(".compmd-component") as HTMLElement,
  };
}

describe("a use with a state file", () => {
  it("gets null for a file not there yet, in edit given a writer, without W133", async () => {
    const { stateFiles } = writer();
    const { shown, drawn, errors, modes } = page({ stateFiles });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    expect(drawn).toEqual([{ params: { src: null }, mode: "edit" }]);
    expect(errors).toEqual([]);
    expect(modes).toEqual([{ component: "sketch", use: expect.any(String) as string, reason: undefined }]);
  });

  it("is in view without a writer, and says why", async () => {
    const { shown, drawn, modes, context, box } = page();
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    expect(drawn[0]?.mode).toBe("view");
    expect(modes.map((report) => report.reason)).toEqual(["no-writer"]);
    press(box());
    await expect(context().save("src", new Blob(["a"]))).rejects.toThrow("the use is in view mode");
  });

  it("writes a save after a reader's press in its box, and none before it, during mount, or past the cap", async () => {
    const { stateFiles, written } = writer({ cap: () => 4 });
    const { shown, context, box, saveInMount } = page({ stateFiles });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    await expect(saveInMount()).rejects.toThrow("during mount or update");
    await expect(context().save("src", new Blob(["a"]))).rejects.toThrow("hasn't clicked, touched or pressed a key");
    // An event of the component's own counts for nothing.
    box().dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await expect(context().save("src", new Blob(["a"]))).rejects.toThrow("hasn't clicked");
    press(box());
    await expect(context().save("src", new Blob(["plan"]))).resolves.toBeUndefined();
    await expect(context().save("src", new Blob(["plans"]))).rejects.toThrow("5 bytes, more than the cap of 4");
    await expect(context().save("other", new Blob(["a"]))).rejects.toThrow("other isn't a writable file param");
    await expect(context().save("src", "plan" as unknown as Blob)).rejects.toThrow("aren't a Blob");
    expect(await Promise.all(written.map(async (save) => ({ ...save, text: await save.text })))).toEqual([{ url: "./garden-plan.excalidraw", text: "plan", component: "sketch" }]);
  });

  it("turns to view in a read-only view, its component updated and a pending save rejected, and back", async () => {
    const { stateFiles, finish } = writer({}, true);
    const { shown, drawn, modes, context, box } = page({ stateFiles });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    press(box());
    const pending = context().save("src", new Blob(["plan"]));
    shown.readOnly(true);
    await expect(pending).rejects.toThrow("turned to view mode before it was written");
    finish();
    shown.readOnly(false);
    expect(drawn.map((draw) => draw.mode)).toEqual(["edit", "view", "edit"]);
    expect(modes.map((report) => report.reason)).toEqual([undefined, "read-only", undefined]);
  });

  it("views while the page prints, and edits after", async () => {
    const { stateFiles } = writer();
    const { shown, drawn } = page({ stateFiles });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    const modes: Mode[] = [];
    window.print = () => {
      modes.push(drawn.at(-1)?.mode ?? "edit");
    };
    await shown.print();
    expect(modes).toEqual(["view"]);
    expect(drawn.map((draw) => draw.mode)).toEqual(["edit", "view", "edit"]);
  });

  it("asks the host's writer again when the host says its answers changed", async () => {
    let own = false;
    const { stateFiles } = writer({ viewReason: () => (own ? undefined : "not-own") });
    const { shown, drawn, modes } = page({ stateFiles });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    own = true;
    shown.remode();
    expect(drawn.map((draw) => draw.mode)).toEqual(["view", "edit"]);
    expect(modes.map((report) => report.reason)).toEqual(["not-own", undefined]);
  });

  it("isn't sent its own save back, and gets a file changed otherwise as an update", async () => {
    const { stateFiles } = writer();
    let file: File | undefined;
    const files: FileSource = () => Promise.resolve(file ?? { unavailable: "missing" });
    const { shown, drawn, context, box } = page({ stateFiles, files });
    shown.render(tree(sketch(SRC)));
    await shown.drawn();
    press(box());
    await context().save("src", new Blob(["plan"]));
    file = new File(["plan"], "garden-plan.excalidraw");
    shown.filesChanged({ file: () => true, image: () => false });
    await shown.drawn();
    expect(drawn).toHaveLength(1);
    file = new File(["plan, the shed moved"], "garden-plan.excalidraw");
    shown.filesChanged({ file: () => true, image: () => false });
    await shown.drawn();
    expect(drawn.map((draw) => draw.params.src)).toEqual([null, file]);
  });

  it("isn't writable from a pack's file, and a use without a state file reports nothing", async () => {
    const { stateFiles } = writer();
    const { shown, drawn, modes } = page({ stateFiles });
    shown.render(tree(sketch({ ...SRC, pack: true })));
    await shown.drawn();
    expect(drawn[0]?.mode).toBe("view");
    expect(modes.map((report) => report.reason)).toEqual(["unwritable"]);
    shown.render(tree(sketch()));
    await shown.drawn();
    expect(drawn.at(-1)?.mode).toBe("view");
    expect(modes).toHaveLength(1);
  });
});
