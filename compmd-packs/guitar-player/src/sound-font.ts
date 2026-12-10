// The Sonivox SoundFont alphaTab ships (General MIDI, its piano and its guitars among them), in the module itself, so a
// strict frame, which fetches nothing, has it.
import sonivox from "@coderline/alphatab/soundfont/sonivox.sf3?inline";

/** The bytes of `dataUrl`, a base64 `data:` URL. */
export function bytesOf(dataUrl: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (char) => char.charCodeAt(0));
}

let bytes: Uint8Array<ArrayBuffer> | undefined;

/** Sonivox's bytes, decoded once per frame. */
export const soundFont = (): Uint8Array<ArrayBuffer> => (bytes ??= bytesOf(sonivox));
