// The self-check (docs/tauri-plugin.md, decision 9): what the page drew in a real webview, after it has settled, then
// the hosting check every host runs (`@compmd/sandbox/check`, docs/hosting.md, decision 11), with Tauri's API as what a
// frame must not see. The strict frames' insides are another origin's, which the page can't read, so the sandbox's
// observer says what mounted in them, and the component sets an input to its frame's origin.

import type { Observation, View, ViewEvents } from "@compmd/sandbox";
import { runCheck } from "@compmd/sandbox/check";
import { sandbox } from "virtual:compmd";
import { given, playerListens } from "./player.ts";

/** Tauri's globals: what a frame's code would call the app with, and must not see. */
const TAURI = ["__TAURI_INTERNALS__", "__TAURI__"];

/** How the app runs: showing the document, checking it, or checking that broken frames say so. */
export type Mode = "show" | "check" | "check-broken";

/** What the page drew, and saw. */
export interface DrawnPage {
  view: View;
  container: HTMLElement;
  /** Where the hosting check draws its own document. */
  hosting: HTMLElement;
  /** The document's host components, among them the Mermaid pack's, whose module the hosting check loads by URL. */
  components: readonly { name: string; module?: { pack: string; version: string; path: string } }[];
  observation: Observation;
  errors: readonly ViewEvents["error"][];
  sets: readonly ViewEvents["set"][];
  diagnostics: readonly unknown[];
}

/** The check's outcome: whether it passed, and what it found. */
export interface Report {
  ok: boolean;
  message: string;
}

/** How long a check waits for the page to settle and say what it needs, in ms. */
const WAIT_MS = 30_000;

/** Waits until `done` holds, or `WAIT_MS` has passed. */
async function until(done: () => boolean): Promise<void> {
  const end = Date.now() + WAIT_MS;
  while (!done() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 50));
}

/** Whether a component named `name` mounted in one of the page's frames. */
const mounted = (observation: Observation, name: string) =>
  observation.events.some((event) => event.type === "mounted" && event.component === name && event.frame !== "");

/** What the component reported its frame sees, from the value of its `set`. */
function seenBy(value: unknown): { origin?: unknown; tauri?: unknown; ipc?: unknown; posted?: unknown } | undefined {
  try {
    return JSON.parse(String(value)) as { origin?: unknown; tauri?: unknown; ipc?: unknown; posted?: unknown };
  } catch {
    return undefined;
  }
}

/** Checks what `drawn` shows, as `mode` expects it. */
export async function checkDrawn(mode: Exclude<Mode, "show">, drawn: DrawnPage): Promise<Report> {
  const failed: string[] = [];
  const { observation, errors, sets, container } = drawn;
  if (mode === "check-broken") {
    await until(() => errors.length > 0);
    if (!errors.some(({ reason, message }) => reason === "failed" && message.includes("didn't load its runtime"))) failed.push(`no error for frames whose runtime is missing (errors: ${JSON.stringify(errors)})`);
    return failed.length === 0 ? { ok: true, message: "broken frames: the sandbox said so" } : { ok: false, message: failed.join("; ") };
  }
  // Waiting for the page to settle is a courtesy, not a check: `settled` waits for an animation frame, which WebKit may
  // hold back for a window that isn't on screen. Each check below waits for what it looks at.
  await Promise.race([drawn.view.settled(), new Promise((resolve) => setTimeout(resolve, 5000))]);
  // Tokens inside the block's lines: each line is a span (`.compmd-line`) before it is highlighted too.
  const highlighted = () => (container.querySelector("pre code.language-rust")?.querySelectorAll(".compmd-line > span").length ?? 0) > 1;
  const origin = () => sets.find(({ input }) => input === "origin");
  await until(() => (mounted(observation, "mermaid") && mounted(observation, "probe") && highlighted() && origin() !== undefined) || errors.length > 0);
  if (drawn.diagnostics.length > 0) failed.push(`diagnostics: ${JSON.stringify(drawn.diagnostics)}`);
  if (errors.length > 0) failed.push(`errors: ${JSON.stringify(errors)}`);
  if (!mounted(observation, "mermaid")) failed.push("the Mermaid diagram didn't mount in its frame");
  if (!mounted(observation, "probe")) failed.push("the JSX component didn't mount in its frame");
  if (!highlighted()) failed.push("the code block isn't highlighted");
  // The component set its input to what its frame sees, as JSON text.
  const seen = seenBy(origin()?.value);
  if (seen?.origin !== "null") failed.push(`the component's frame isn't sandboxed: it sees ${JSON.stringify(seen)}`);
  if (seen?.tauri !== false) failed.push(`the component's frame can reach Tauri: it sees ${JSON.stringify(seen)}`);
  // Where WebKit gives the frame Tauri's message handler, the probe posted a call to `report` through it, without the
  // key, which would have ended the app with its own message by now; it must have run nothing (Risks, layer 3).
  if (seen?.ipc === true && seen.posted !== true) failed.push(`the probe found WebKit's \`ipc\` handler but didn't post through it: it sees ${JSON.stringify(seen)}`);
  const guarded = seen?.ipc === true ? "; a strict frame's call through WebKit's ipc handler ran nothing" : "";
  const fallbacks = observation.events.filter((event) => event.type === "fallback");
  if (fallbacks.length > 0) failed.push(`fallbacks: ${JSON.stringify(fallbacks)}`);
  // Embeds need the player page on http where the bundle is on a scheme; elsewhere the plugin gives none.
  const { origin: bundle = "", player } = given();
  if (player === undefined && !bundle.startsWith("http:")) failed.push("the plugin gave no address for the player page: is its port taken?");
  if (player !== undefined && !(await playerListens(player, sandbox.frames))) failed.push(`the player page on ${player} didn't load`);
  // The hosting check, on the bundled Mermaid pack's module.
  const mermaid = drawn.components.find(({ name }) => name === "mermaid")?.module;
  const packs = mermaid ? [{ place: mermaid, params: { code: "graph LR; A --> B", theme: "auto" } }] : [];
  if (!mermaid) failed.push("the Mermaid component has no built module, which the hosting check loads by URL");
  // Tauri's invoke key guards WebKit's handler, which the probe's call above shows (docs/tauri-plugin.md, decision 8).
  const hosting = await runCheck({ container: drawn.hosting, frames: sandbox.frames, modules: sandbox.modules, hostApi: TAURI, webkitIpc: "guarded", packs });
  failed.push(...hosting.failed.map((failure) => `the hosting check: ${failure}`));
  return failed.length === 0
    ? { ok: true, message: `the diagram, the highlighted code and the component in its strict frame drew${guarded}; the hosting check passed (${String(hosting.passed.length)} checks)` }
    : { ok: false, message: failed.join("; ") };
}
