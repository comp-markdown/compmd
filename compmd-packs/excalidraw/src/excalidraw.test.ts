// The component in happy-dom, with Excalidraw stood in for by a React component that records what it is given
// (Excalidraw doesn't load in happy-dom, which has no canvas): what is tested is the component's own. The drawing
// read and handed to Excalidraw, its tools in `edit` only, saves after the reader's action alone, a refused save shown,
// a file changed by someone else, a file that isn't a drawing, and the drawing going. The browser tests draw with
// Excalidraw itself, in the strict sandbox.
import type { MountContext } from "@compmd/pack/component";
import { afterEach, describe, expect, it, vi } from "vitest";

/** The props the component gives Excalidraw that the tests read. */
interface ExcalidrawProps {
  initialData: { elements: { id: string }[] };
  onChange: (elements: { id: string; version: number }[], appState: { viewBackgroundColor: string }, files: object) => void;
  viewModeEnabled: boolean;
  theme: string;
  UIOptions: unknown;
  aiEnabled: boolean;
  name: string;
}

const { api, given } = vi.hoisted(() => ({
  api: { addFiles: vi.fn(), updateScene: vi.fn() },
  given: [] as ExcalidrawProps[],
}));

vi.mock("@excalidraw/excalidraw", () => ({
  CaptureUpdateAction: { NEVER: "NEVER" },
  Excalidraw: (props: ExcalidrawProps & { excalidrawAPI: (api: unknown) => void }) => {
    given.push(props);
    props.excalidrawAPI(api);
    return null;
  },
  hashElementsVersion: (elements: { version: number }[]) => elements.reduce((sum, element) => sum + element.version, 0),
  restore: (data: { elements?: unknown[] } | null) => ({ elements: data?.elements ?? [], appState: { viewBackgroundColor: "#ffffff" }, files: {} }),
  serializeAsJSON: (elements: unknown[]) => JSON.stringify({ type: "excalidraw", elements }),
}));
vi.mock("./bundled-fonts.ts", () => ({ addInterfaceFont: () => undefined, withoutInterfaceFont: (css: string) => css }));
// The frame's `FontFace`, which the component hands to the stood-in `addInterfaceFont`: happy-dom has none.
vi.stubGlobal("FontFace", function FontFace() {});

const { default: component, CLASSES } = await import("./excalidraw.ts");
const { SAVE_PAUSE } = await import("./drawing-saves.ts");

/** The stand-in Excalidraw's latest props, once it has been drawn. */
async function latest(): Promise<ExcalidrawProps> {
  await vi.waitFor(() => {
    expect(given.length).toBeGreaterThan(0);
  });
  return given.at(-1) as ExcalidrawProps;
}

const plan = (...ids: string[]) => new File([JSON.stringify({ type: "excalidraw", elements: ids.map((id) => ({ id })) })], "plan.excalidraw");

/** The component drawing `src`, with a context of the test's own that records saves, failures and what it is busy with. */
function drawing({ src = plan("bed"), mode = "edit", readOnly = false, save = () => Promise.resolve() }: { src?: File | null; mode?: string; readOnly?: boolean; save?: () => Promise<void> } = {}) {
  const target = document.body.appendChild(document.createElement("div"));
  const saved: { param: string; text: Promise<string>; type: string }[] = [];
  const failures: string[] = [];
  const busy: Promise<unknown>[] = [];
  const context = {
    params: { src, "read-only": readOnly },
    fallback: { text: "The garden plan", element: document.createElement("span") },
    scheme: "light",
    lang: "en",
    mode,
    save: (param: string, contents: Blob) => {
      saved.push({ param, text: contents.text(), type: contents.type });
      return save();
    },
    fail: (message: string) => failures.push(message),
    busy: (work: Promise<unknown>) => busy.push(work),
  } as unknown as MountContext & { mode: string };
  const mounted = component(target, context);
  const holder = () => target.querySelector<HTMLElement>(`.${CLASSES.drawing}`);
  const act = () => holder()?.dispatchEvent(new Event("pointerdown"));
  return { target, context, mounted, saved, failures, busy, holder, act };
}

afterEach(() => {
  given.length = 0;
  api.updateScene.mockClear();
  document.body.replaceChildren();
  vi.useRealTimers();
});

/**
 * A fake clock for the saves' pause, once the stand-in Excalidraw is drawn: only `setTimeout`, so React, which draws on
 * its own schedule, is left as it is.
 */
function useClock(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

describe("excalidraw", () => {
  it("hands the file's drawing to Excalidraw, with its tools in edit, its name, the page's theme, and no file actions", async () => {
    const { holder } = drawing();
    const props = await latest();
    expect(props.initialData.elements.map((element) => element.id)).toEqual(["bed"]);
    expect([props.viewModeEnabled, props.theme, props.name, props.aiEnabled]).toEqual([false, "light", "The garden plan", false]);
    expect(props.UIOptions).toEqual({ canvasActions: { loadScene: false, saveToActiveFile: false, export: false, saveAsImage: false, toggleTheme: null } });
    expect([holder()?.getAttribute("role"), holder()?.getAttribute("aria-label")]).toEqual(["region", "The garden plan"]);
  });

  it("starts an empty drawing when the file isn't there yet", async () => {
    drawing({ src: null });
    expect((await latest()).initialData.elements).toEqual([]);
  });

  it("shows the drawing without its tools in view, and with read-only", async () => {
    drawing({ mode: "view" });
    expect((await latest()).viewModeEnabled).toBe(true);
    given.length = 0;
    drawing({ readOnly: true });
    expect((await latest()).viewModeEnabled).toBe(true);
  });

  it("saves the drawing once the reader acts in it, not for Excalidraw's own changes before", async () => {
    const { saved, act } = drawing();
    const props = await latest();
    useClock();
    props.onChange([{ id: "bed", version: 2 }], { viewBackgroundColor: "#ffffff" }, {});
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(saved).toEqual([]);
    act();
    props.onChange([{ id: "bed", version: 3 }, { id: "shed", version: 1 }], { viewBackgroundColor: "#ffffff" }, {});
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(saved).toHaveLength(1);
    const [save] = saved;
    expect([save?.param, save?.type, JSON.parse((await save?.text) ?? "")]).toEqual(["src", "application/vnd.excalidraw+json", { type: "excalidraw", elements: [{ id: "bed", version: 3 }, { id: "shed", version: 1 }] }]);
  });

  it("saves nothing while in view, and saves again once back in edit", async () => {
    const { context, mounted, saved, act } = drawing({ mode: "view" });
    const props = await latest();
    act();
    props.onChange([{ id: "bed", version: 2 }], { viewBackgroundColor: "#ffffff" }, {});
    context.mode = "edit";
    mounted?.update?.(context.params, {});
    await vi.waitFor(() => {
      expect(given.at(-1)?.viewModeEnabled).toBe(false);
    });
    useClock();
    props.onChange([{ id: "bed", version: 3 }], { viewBackgroundColor: "#ffffff" }, {});
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(saved).toHaveLength(1);
    expect(JSON.parse((await saved[0]?.text) ?? "")).toEqual({ type: "excalidraw", elements: [{ id: "bed", version: 3 }] });
  });

  it("says why the host refused a save, and keeps the drawing", async () => {
    const { target, act } = drawing({ save: () => Promise.reject(new Error("the file is past its 25 MB cap")) });
    const props = await latest();
    useClock();
    act();
    props.onChange([{ id: "bed", version: 2 }], { viewBackgroundColor: "#ffffff" }, {});
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    const note = () => target.querySelector<HTMLElement>(`.${CLASSES.note}`);
    expect(note()?.hidden).toBe(false);
    expect(note()?.textContent).toBe("Not saved: the file is past its 25 MB cap");
    expect(target.querySelector(`.${CLASSES.drawing}`)).not.toBeNull();
  });

  it("becomes the file someone else changed, outside Excalidraw's history", async () => {
    const { context, mounted, busy } = drawing();
    await latest();
    mounted?.update?.({ ...context.params, src: plan("bed", "pond") }, {});
    await Promise.all(busy);
    expect(api.updateScene).toHaveBeenCalledWith({ elements: [{ id: "bed" }, { id: "pond" }], appState: { viewBackgroundColor: "#ffffff" }, captureUpdate: "NEVER" });
  });

  it("fails on a file that isn't a drawing, naming it", async () => {
    const { failures, busy } = drawing({ src: new File(["# notes"], "notes.excalidraw") });
    await Promise.all(busy);
    expect(failures).toEqual(["notes.excalidraw isn't an Excalidraw drawing: it isn't JSON"]);
  });

  it("empties its box when it goes", async () => {
    const { target, mounted } = drawing();
    await latest();
    mounted?.destroy?.();
    expect(target.childElementCount).toBe(0);
  });
});
