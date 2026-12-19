// A file param as a frame names it in `file`, `open` or `save`: strict code may have written the message, so only one
// of the protocol's shape is read, and it is checked against what the parent sent the frame where it is answered.
import type { FileParam } from "@compmd/render";

/**
 * `data` as a file param, or `undefined` when it isn't one of the protocol's shape.
 *
 * @example
 * fileParamIn({ key: "src", url: "./a.pdf", destination: "file", pack: false, read: true }); // the param
 * fileParamIn({ url: 7 }); // undefined
 */
export function fileParamIn(data: unknown): FileParam | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const { key, url, destination, pack, accept, read, write } = data as Record<string, unknown>;
  if (typeof key !== "string" || typeof url !== "string" || (destination !== "file" && destination !== "url") || typeof pack !== "boolean" || typeof read !== "boolean") return undefined;
  if (accept !== undefined && !(Array.isArray(accept) && accept.every((entry) => typeof entry === "string"))) return undefined;
  if (write !== undefined && write !== true) return undefined;
  return { key, url, destination, pack, read, ...(accept === undefined ? {} : { accept }), ...(write ? { write } : {}) };
}
