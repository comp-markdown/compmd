// `excalidraw`: a drawing the reader draws in the document, with Excalidraw (docs/excalidraw-pack.md). The drawing is
// the use's state file, a `.excalidraw` file the document names (docs/component-state.md): read when the component
// mounts, and saved through the host's `save` as the reader draws, once the reader pauses. In `view`, or with
// `read-only`, Excalidraw shows the drawing without its tools, and nothing is saved. The component keeps its
// Excalidraw for as long as it is mounted, so an update for the scheme, the mode or the box going over the window keeps
// the drawing, its history and its zoom; a new file, changed by someone else, replaces the drawing.
// First, before Excalidraw makes its font faces.
import { addInterfaceFont, withoutInterfaceFont } from "./bundled-fonts.ts";
import { CaptureUpdateAction, Excalidraw, hashElementsVersion } from "@excalidraw/excalidraw";
import css from "@excalidraw/excalidraw/index.css?inline";
import type { AppState, BinaryFiles, ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { component, DrawingSheet } from "@compmd/pack/component";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { DrawingSaves, type SaveState } from "./drawing-saves.ts";
import { fileText, SCENE_TYPE, sceneOf, type Scene } from "./scene-file.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The drawing's file; `null` while it isn't there yet. */
  src: File | null;
  /** Whether the drawing only shows, whatever the host's mode. */
  "read-only": boolean;
}

/** The classes the component's elements have. */
export const CLASSES = {
  drawing: "compmd-excalidraw",
  note: "compmd-excalidraw-note",
} as const;

/**
 * What Excalidraw offers besides drawing: nothing that opens or saves a file of the reader's, or downloads one, which a
 * strict frame can't do and the drawing's own file replaces; the theme follows the page.
 */
const UI_OPTIONS: ExcalidrawProps["UIOptions"] = {
  canvasActions: { loadScene: false, saveToActiveFile: false, export: false, saveAsImage: false, toggleTheme: null },
};

/** The events that are a reader's action in the box, after which a change of the drawing is the reader's to save. */
const ACTIONS = ["pointerdown", "keydown", "touchstart"] as const;

/** Excalidraw's stylesheet, adopted once by the frame. */
let sheet: DrawingSheet | undefined;

/** What the drawing's state is: its elements' versions, its background and its images, so a change of the view alone (the pointer, a scroll, the zoom) is no change. */
export function sceneKey(elements: readonly ExcalidrawElement[], appState: Pick<AppState, "viewBackgroundColor">, files: BinaryFiles): string {
  return [hashElementsVersion(elements), appState.viewBackgroundColor, Object.keys(files).length].join(" ");
}

/** What the box says of the saves: nothing once saved, why when the host refused one. */
function showState(note: HTMLElement, state: SaveState): void {
  note.hidden = state.kind === "saved";
  note.textContent = state.kind === "refused" ? `Not saved: ${state.message}` : "";
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default component<Params>((target, context) => {
  const document = target.ownerDocument;
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(withoutInterfaceFont(css), document.head);
    addInterfaceFont(document.fonts, FontFace);
  }
  const holder = document.createElement("div");
  holder.className = CLASSES.drawing;
  holder.setAttribute("role", "region");
  holder.setAttribute("aria-label", context.fallback.text);
  holder.style.cssText = "position: relative; width: 100%; height: 100%;";
  const canvas = holder.appendChild(document.createElement("div"));
  canvas.style.cssText = "position: absolute; inset: 0;";
  const note = holder.appendChild(document.createElement("p"));
  note.className = CLASSES.note;
  note.setAttribute("role", "status");
  note.hidden = true;
  note.style.cssText = "position: absolute; inset-inline-start: 0.5rem; inset-block-end: 0.5rem; margin: 0; padding: 0.25em 0.5em; border-radius: 4px; font: 0.85rem system-ui, sans-serif; background: #fff3cd; color: #5c4400; z-index: 10;";
  target.replaceChildren(holder);

  const root = createRoot(canvas);
  let params = context.params;
  let api: ExcalidrawImperativeAPI | undefined;
  let scene: Scene | undefined;
  // A change before the reader acts is Excalidraw's own (its fonts measured, the file brought to its current format):
  // the file keeps what it holds until the reader draws.
  let acted = false;
  for (const type of ACTIONS) holder.addEventListener(type, () => { acted = true; }, { capture: true });

  const editing = () => context.mode === "edit" && !params["read-only"];
  const saves = new DrawingSaves(
    (text) => context.save("src", new Blob([text], { type: SCENE_TYPE })),
    (state) => { showState(note, state); },
  );
  const onChange: ExcalidrawProps["onChange"] = (elements, appState, files) => {
    if (!acted || !editing()) return;
    saves.changed(sceneKey(elements, appState, files), () => fileText(elements, appState, files));
  };
  const render = () => {
    if (scene === undefined) return;
    root.render(
      createElement(Excalidraw, {
        initialData: scene,
        excalidrawAPI: (given) => { api = given; },
        onChange,
        viewModeEnabled: !editing(),
        theme: context.scheme === "dark" ? "dark" : "light",
        UIOptions: UI_OPTIONS,
        aiEnabled: false,
        name: context.fallback.text,
      }),
    );
  };
  /** The scene in `file`, which the saves take as what the file holds. */
  const read = async (file: File | null) => {
    const read = await sceneOf(file);
    saves.known(fileText(read.elements, read.appState, read.files));
    return read;
  };
  /** Shows `failure` as the host does (spec §7.4): the fallback until the next update, which puts the drawing back. */
  const fail = (failure: unknown) => { context.fail(messageOf(failure)); };

  const start = (file: File | null) =>
    read(file).then((first) => {
      scene = first;
      if (holder.parentNode !== target) target.replaceChildren(holder);
      render();
    }, fail);
  context.busy(start(params.src));

  return {
    update: (next) => {
      const fileChanged = next.src !== params.src;
      params = next;
      if (!editing()) saves.cancel();
      if (scene === undefined) {
        context.busy(start(next.src));
        return;
      }
      if (holder.parentNode !== target) target.replaceChildren(holder);
      render();
      if (!fileChanged) return;
      // Someone else changed the file (spec §7.4): the drawing becomes it, outside Excalidraw's history.
      context.busy(
        read(next.src).then((changed) => {
          api?.addFiles(Object.values(changed.files));
          api?.updateScene({ elements: changed.elements, appState: { viewBackgroundColor: changed.appState.viewBackgroundColor }, captureUpdate: CaptureUpdateAction.NEVER });
        }, fail),
      );
    },
    destroy: () => {
      saves.cancel();
      root.unmount();
      target.replaceChildren();
    },
  };
});
