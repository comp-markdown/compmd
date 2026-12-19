// A use's `file` and `url` params (spec §7.3, §7.4, §12.3): what the tree marks of each, and what a host gives the
// renderer for one (docs/files-in-the-sandbox.md, decision 1).
import type { RefusedImage } from "./images.ts";
import { isComponent, rendererOf, walk, type ExpandedCode, type ExpandedNode, type ExpandedParam } from "./tree.ts";

/**
 * A `file` or `url` param of a use, as the tree marks it: its key, its destination as written (resolved against the
 * document by the processor; a pack's file by its place), and, for a file, what types it takes and whether its
 * component reads it.
 */
export interface FileParam {
  key: string;
  url: string;
  destination: "file" | "url";
  pack: boolean;
  accept?: readonly string[];
  /** `false` when the component gets the file's details only (spec §7.3). */
  read: boolean;
  /** `true` for a writable file param, whose file is the use's state file (spec §7.3); absent otherwise. */
  write?: true;
}

/**
 * What a component gets for a file declared `read: false` (spec §7.4): `size` in bytes, or `null` when the host can't
 * tell it (no length from the server, or a compressed answer's); `modified` an ISO timestamp, or `null`.
 */
export interface FileDetails {
  name: string;
  type: string;
  size: number | null;
  modified: string | null;
}

/** Why a file can't be had (W133): not there, not of a type `accept` lists, or larger than the cap of a read file. */
export type FileProblem = "missing" | "type" | "too-large";

/** A file the host can't give, and why. */
export interface UnavailableFile {
  unavailable: FileProblem;
}

/**
 * What a host gives for a file param: its `File`, or its details for one not read; for a `url` param, the address;
 * `{ refused: origin }` when the reader hasn't allowed its origin; or `{ unavailable }` with why it can't be had.
 */
export type FileAnswer = File | FileDetails | string | RefusedImage | UnavailableFile;

/**
 * Where a page's file params' files come from (`SurfaceOptions.files`), asked for `param` of a use of `component`, by
 * name: a host answers a `url` param by the component's trust (spec §15).
 */
export type FileSource = (param: FileParam, component: string) => Promise<FileAnswer>;

/**
 * The `file` and `url` params of a use's params, those for every width (a destination has no breakpoint), as the tree
 * marks them.
 *
 * @example
 * fileParamsOf(node.params); // [{ key: "src", url: "./minutes.pdf", destination: "file", pack: false, read: true }]
 */
export function fileParamsOf(params: readonly ExpandedParam[]): FileParam[] {
  return params.flatMap((param) => {
    const { key, value, destination } = param;
    if (destination === undefined || param.breakpoint !== null || typeof value !== "string") return [];
    const write = destination === "file" && param.write === true ? { write: true as const } : {};
    return [{ key, url: value, destination, pack: param.pack === true, ...(param.accept ? { accept: param.accept } : {}), read: param.read !== false, ...write }];
  });
}

/**
 * The writable file params of a use's params: its state files (spec §7.3).
 *
 * @example
 * stateFilesOf(node.params); // [{ key: "src", url: "./garden-plan.excalidraw", destination: "file", pack: false, read: true, write: true, … }]
 */
export const stateFilesOf = (params: readonly ExpandedParam[]): FileParam[] => fileParamsOf(params).filter((param) => param.write === true);

/**
 * Every file param of the uses in `nodes`, an example's included: what a host may give a frame it sent them to.
 *
 * @example
 * fileSources(tree.children).map((param) => param.url); // ["./minutes.pdf", "https://example.org/timetable"]
 */
export function fileSources(nodes: readonly ExpandedNode[]): FileParam[] {
  const params: FileParam[] = [];
  walk(nodes, (node) => {
    const example = node.type === "code" ? (node as ExpandedCode).document : undefined;
    if (example) params.push(...fileSources(example.children));
    const use = isComponent(node) ? node : rendererOf(node);
    if (use) params.push(...fileParamsOf(use.params));
  });
  return params;
}

/**
 * The state files of `nodes`' uses, an example's too, each with the name of the component whose use it is: what a
 * parent sent a frame, which alone a save from it may write (docs/component-state.md, decision 12).
 *
 * @example
 * stateFileUses(tree.children); // [{ component: "excalidraw", param: { key: "src", url: "./plan.excalidraw", write: true, … } }]
 */
export function stateFileUses(nodes: readonly ExpandedNode[]): { component: string; param: FileParam }[] {
  const uses: { component: string; param: FileParam }[] = [];
  walk(nodes, (node) => {
    const example = node.type === "code" ? (node as ExpandedCode).document : undefined;
    if (example) uses.push(...stateFileUses(example.children));
    const use = isComponent(node) ? node : rendererOf(node);
    if (use) uses.push(...stateFilesOf(use.params).map((param) => ({ component: use.name, param })));
  });
  return uses;
}

/** Whether `answer` is a file's details, as a host gives them for a file not read. */
export const isFileDetails = (answer: unknown): answer is FileDetails =>
  typeof answer === "object" &&
  answer !== null &&
  typeof (answer as FileDetails).name === "string" &&
  typeof (answer as FileDetails).type === "string" &&
  ((answer as FileDetails).size === null || typeof (answer as FileDetails).size === "number") &&
  ((answer as FileDetails).modified === null || typeof (answer as FileDetails).modified === "string");
