// What a use's fallback says it shows for, in the error a page or frame reports: the component's error, or why its
// file can't be had (W133, spec §7.4).
import type { ComponentError } from "./contract.ts";
import type { FileProblem } from "./file-params.ts";
import { messageOf } from "./message-of.ts";

/** Why a file can't be had, as a sentence's end. */
const PROBLEMS: Readonly<Record<FileProblem, string>> = {
  missing: "it isn't there, or its server refused it",
  type: "it isn't of a type its `accept` lists",
  "too-large": "it is larger than the cap for a file read",
};

/**
 * The message of `error`: why its file can't be had, for a file param's; else what it threw, empty without anything.
 *
 * @example
 * fallbackMessage({ component: "embed-pdf", reason: "file", param: "src", why: "type" });
 * // "the file of `src` can't be had: it isn't of a type its `accept` lists"
 */
export function fallbackMessage(error: ComponentError): string {
  if (error.reason === "file") return `the file of \`${error.param ?? ""}\` can't be had: ${PROBLEMS[error.why ?? "missing"]}`;
  return error.error === undefined ? "" : messageOf(error.error);
}
