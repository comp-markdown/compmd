// `jq`: runs a ```jq block, its text the `code` param, over `input`, any JSON value the document gives it (its
// frontmatter's, a data file's, remote data), and shows what jq outputs. jq-wasm's inline build is bundled in: nothing
// is fetched, and it runs in the host's strict sandbox.
import { raw } from "jq-wasm/inline";
import { draw } from "@compmd/pack/component";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The query: the code block's text, or the leaf's param. */
  code: string;
  /** What it runs over; `null` when the document gives nothing, as `jq -n` does. */
  input?: unknown;
  /** Strings written as text, without quotes, as `jq -r` writes them. */
  raw: boolean;
}

/**
 * What jq writes for `code` over `input`, as the jq command does: each output pretty-printed, one after another.
 *
 * @throws Error with what jq wrote to stderr, as it wrote it, when the query doesn't compile or fails on the input.
 */
export async function run({ code, input, raw: asText }: Params): Promise<string> {
  const result = await raw(JSON.stringify(input ?? null), code, asText ? ["-r"] : []);
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || `jq stopped with exit code ${String(result.exitCode)}`);
  return result.stdout;
}

/** The output, as a code block shows it: text, in the box's monospace font, scrolled rather than wrapped. */
function outputBlock(text: string, document: Document): HTMLPreElement {
  const block = document.createElement("pre");
  block.className = "jq-output";
  block.style.cssText = "margin: 0; overflow-x: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em;";
  const code = block.appendChild(document.createElement("code"));
  code.textContent = text;
  return block;
}

export default draw<Params>(async (params) => outputBlock(await run(params), globalThis.document));
