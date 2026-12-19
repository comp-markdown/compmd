// A use's files, asked for before it mounts (spec §7.4, docs/files-in-the-sandbox.md, decision 1): every file param's
// answer, and what they come to for the use: the values its component gets, an origin the reader hasn't allowed, or
// the first file that can't be had (W133).
import { isFileDetails, type FileAnswer, type FileParam, type FileProblem, type FileSource } from "./file-params.ts";

/** What a use's file params' answers come to. */
export type UseFiles =
  /** Each param's value for the component: its `File`, its details, or a page's address. */
  | { values: Record<string, unknown> }
  /** An origin the reader hasn't allowed: the use shows its fallback with a way to allow it, and no warning. */
  | { refused: string }
  /** A file that can't be had: W133, and the use shows its fallback. */
  | { unavailable: { param: string; why: FileProblem } };

/**
 * Asks `source` for each of `params` of a use of `component`, and what their answers come to: a file that can't be had first, then an origin
 * refused, else the values. Without a source, a `url` param's value is its address as written, and a file can't be had:
 * the host gives no files. An answer that isn't one a param takes (text for a file, a file for a page) can't be had.
 * A writable param's file that isn't there is `null`, not a file that can't be had: its first save creates it (spec §7.4).
 *
 * @example
 * await useFiles(fileParamsOf(node.params), files, node.name); // { values: { src: File } }
 */
export async function useFiles(params: readonly FileParam[], source: FileSource | undefined, component: string): Promise<UseFiles> {
  const answers = await Promise.all(params.map((param) => answerOf(param, source, component)));
  const values: Record<string, unknown> = {};
  let refused: string | undefined;
  for (const [index, answer] of answers.entries()) {
    const param = params[index] as FileParam;
    if (typeof answer === "object" && "unavailable" in answer) {
      if (answer.unavailable !== "missing" || !param.write) return { unavailable: { param: param.key, why: answer.unavailable } };
      values[param.key] = null;
    } else if (typeof answer === "object" && "refused" in answer) refused ??= answer.refused;
    else values[param.key] = answer;
  }
  return refused === undefined ? { values } : { refused };
}

async function answerOf(param: FileParam, source: FileSource | undefined, component: string): Promise<FileAnswer> {
  if (!source) return param.destination === "url" ? param.url : { unavailable: "missing" };
  const answer = await source(param, component).catch((): FileAnswer => ({ unavailable: "missing" }));
  return fits(param, answer) ? answer : { unavailable: "missing" };
}

/** Whether `answer` is one `param` takes: a file or its details for a file, an address for a page, or a refusal. */
function fits(param: FileParam, answer: FileAnswer): boolean {
  if (typeof answer === "string") return param.destination === "url";
  if ("refused" in answer) return typeof answer.refused === "string";
  if ("unavailable" in answer) return true;
  if (param.destination === "url") return false;
  return param.read ? answer instanceof Blob : isFileDetails(answer);
}

/** Which of `params` a value stands for, as the component layer compares them between updates: their keys and destinations. */
export const filesKey = (params: readonly FileParam[]): string => JSON.stringify(params.map(({ key, url, destination, pack, read, write }) => [key, url, destination, pack, read, write === true]));
