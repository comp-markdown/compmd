// A drawing's `.excalidraw` file, read into the scene Excalidraw starts from and written back from what it draws.
// The file is Excalidraw's own format, so it opens in Excalidraw's app as well: elements, the few settings of the view
// worth keeping (the background colour, the grid), and the images pasted in it.
import { restore, serializeAsJSON } from "@excalidraw/excalidraw";
import type { AppState, BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";

/** The file's media type, as Excalidraw's app writes it. */
export const SCENE_TYPE = "application/vnd.excalidraw+json";

/** What Excalidraw starts from: a drawing's elements, view settings and images, restored to the current format. */
export type Scene = ReturnType<typeof restore>;

/**
 * The scene in `file`, or an empty one when the file isn't there yet (`null`): a writable file param's file not there
 * yet is an empty drawing, which the first save creates.
 *
 * @throws An `Error` naming the file when it isn't an Excalidraw drawing.
 */
export async function sceneOf(file: File | null): Promise<Scene> {
  if (file === null) return restore(null, null, null);
  const text = await file.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${file.name} isn't an Excalidraw drawing: it isn't JSON`);
  }
  if (!isDrawing(data)) throw new Error(`${file.name} isn't an Excalidraw drawing`);
  return restore(data, null, null, { repairBindings: true });
}

/** Whether `data` is an Excalidraw drawing's JSON: its `type` says so, or it has a list of elements. */
function isDrawing(data: unknown): data is Parameters<typeof restore>[0] & object {
  if (typeof data !== "object" || data === null) return false;
  const { type, elements } = data as { type?: unknown; elements?: unknown };
  return type === "excalidraw" || Array.isArray(elements);
}

/** The file's text for a drawing, as Excalidraw's app saves it to a local file. */
export function fileText(elements: readonly ExcalidrawElement[], appState: Partial<AppState>, files: BinaryFiles): string {
  return serializeAsJSON(elements, appState, files, "local");
}
