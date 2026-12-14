// The hosting check (docs/hosting.md, decision 11): what every host runs in its real browser or webview, so a host
// knows it serves the bundle as the sandbox needs: a strict frame from its origin, opaque, with no host API and no
// network; a page whose `frame-src` keeps frames there; a highlighted code block; packs' modules by URL; the
// contract's headers, and nothing outside it; and, given a pack, the `registry/` proxy as the page reaches it.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedRoot } from "@compmd/render";
import { sandboxedFrame } from "../frame-loads.ts";
import type { BundleModuleSource } from "../found.ts";
import { givenOrigin } from "../given-origin.ts";
import { messageOf } from "../message-of.ts";
import { createSandbox, type ViewEvents } from "../sandbox.ts";
import { CONTRACT_HEADERS, PLAYER_HEADERS, PLAYER_PAGE } from "./contract.ts";
import { probeCode, seenOf, type ProbeReport } from "./probe.ts";

type Place = NonNullable<HostComponent["module"]>;

/** A pack's module the check draws: its place, and the params its component needs to draw. */
export interface CheckedPack {
  place: Place;
  params?: Readonly<Record<string, unknown>>;
}

export interface CheckOptions {
  /** Where the check draws its document, in the host's page. */
  container: HTMLElement;
  /** The bundle's frames under the origin, `frames/<hash>/` (`virtual:compmd`'s `sandbox.frames`). */
  frames: string;
  /** Where the bundle is served; the adapter's `globalThis.__COMPMD__.origin` without it. */
  origin?: string;
  /** Where the packs' modules are: the bundle's (`virtual:compmd`'s `sandbox.modules`) and the host's store's. */
  modules?: BundleModuleSource;
  /** The host's API, the globals a frame must not see: `__TAURI_INTERNALS__`, Electron's `ipcRenderer`. */
  hostApi?: readonly string[];
  /**
   * WebKit's `ipc` script message handler in a frame: `absent` (the default), as a host without one has it; or
   * `guarded`, for a host whose WebKit gives it to every frame and which refuses a frame's messages itself (Tauri, by
   * its invoke key), which the adapter's own check proves by posting a call that must run nothing.
   */
  webkitIpc?: "absent" | "guarded";
  /** Packs' modules that must load by their URL and draw: a bundled pack's, and one from the host's store. */
  packs?: readonly CheckedPack[];
  /**
   * For a host that fetches registry packs through itself (`fetch: "host"`): a pack its registries have, by name
   * (`@scope/pack`), which the page asks its `registry/` proxy for. Without it, the proxy is skipped.
   */
  registry?: { pack: string };
  /** How long the check waits for what it looks at, in ms (30 000 unless given). */
  timeout?: number;
}

/** What the check found: whether every check passed, each check that passed, each that failed with why, and what it skipped. */
export interface CheckReport {
  ok: boolean;
  passed: string[];
  failed: string[];
  /** What wasn't checked, with why: the `registry/` proxy when the adapter names no pack. */
  skipped: string[];
  /** One line for an adapter's output: what passed, or what failed. */
  message: string;
}

/** A hash no build of the frames has, for a path outside the contract. */
const NO_BUILD = "frames/0000000000000000/strict.html";

/** One check's outcome: a description, and why it failed when it did, or why it was skipped. */
type Outcome = { check: string; failure?: string; skipped?: string };

const passing = (check: string): Outcome => ({ check });
const failing = (check: string, failure: string): Outcome => ({ check, failure });
const skipping = (check: string, why: string): Outcome => ({ check, skipped: why });

/** Waits until `done` holds, or `ms` has passed. */
async function until(done: () => boolean, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (!done() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 50));
}

/** What a request for `url` answers: its status and headers, or why the page couldn't ask. */
async function asked(url: string): Promise<{ status: number; headers: Headers } | { error: string }> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    return { status: response.status, headers: response.headers };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

/**
 * Whether the file at `url` arrives with the contract's headers, exactly: the player page's without a policy header,
 * since the frames' `sandbox` would leave its provider's page nothing to draw with.
 */
async function servedFile(url: string, expected: Readonly<Record<string, string>> = CONTRACT_HEADERS): Promise<Outcome> {
  const check = `\`${url}\` is served with the contract's headers`;
  const answer = await asked(url);
  if ("error" in answer) return failing(check, `the page couldn't fetch it: ${answer.error} (does its policy allow \`connect-src\` to the frames?)`);
  if (answer.status !== 200) return failing(check, `it answered ${String(answer.status)}`);
  const absent = Object.keys(CONTRACT_HEADERS).filter((name) => !(name in expected));
  const wrong = [...Object.entries(expected), ...absent.map((name) => [name, null] as const)].filter(([name, value]) => answer.headers.get(name) !== value);
  return wrong.length === 0 ? passing(check) : failing(check, wrong.map(([name, value]) => `${name} is ${JSON.stringify(answer.headers.get(name))}, not ${JSON.stringify(value)}`).join("; "));
}

/** Whether `url`, outside the contract, is refused with a `404` the page can read. */
async function refused(url: string): Promise<Outcome> {
  const check = `\`${url}\`, outside the contract, is a 404`;
  const answer = await asked(url);
  if ("error" in answer) return failing(check, `the page couldn't read the answer: ${answer.error} (a refusal needs \`Access-Control-Allow-Origin: *\`)`);
  return answer.status === 404 ? passing(check) : failing(check, `it answered ${String(answer.status)}`);
}

/** A pack's versions' tarball URLs in its metadata `body`; `undefined` when it isn't a pack's metadata. */
function tarballsOf(body: unknown): string[] | undefined {
  const versions = (body as { versions?: unknown } | null)?.versions;
  if (typeof versions !== "object" || versions === null) return undefined;
  return Object.values(versions).map((version) => {
    const tarball = (version as { dist?: { tarball?: unknown } } | null)?.dist?.tarball;
    return typeof tarball === "string" ? tarball : "";
  });
}

/**
 * Whether the host's `registry/` proxy, at `base`, passes `pack`'s metadata on with every tarball's URL its own (a
 * path or a URL under `base`), and a tarball through it. What it sends the registry, and that it never fetches a
 * tarball from another origin, the page can't see: those are tested with each proxy.
 */
async function proxied(base: string, pack: string): Promise<Outcome[]> {
  const metadataCheck = `\`registry/\` passes on \`${pack}\`'s metadata, every tarball's URL its own`;
  const tarballCheck = "a tarball comes through `registry/`";
  const url = `${base}${pack.replace("/", "%2f")}`;
  let body: unknown;
  try {
    const response = await fetch(url, { cache: "no-store", headers: { accept: "application/vnd.npm.install-v1+json" } });
    if (response.status !== 200) return [failing(metadataCheck, `it answered ${String(response.status)}`), skipping(tarballCheck, "no metadata to take a tarball's URL from")];
    body = await response.json();
  } catch (error) {
    return [failing(metadataCheck, `the page couldn't fetch it: ${messageOf(error)} (does its policy allow \`connect-src\` to \`registry/\`?)`), skipping(tarballCheck, "no metadata to take a tarball's URL from")];
  }
  const tarballs = (tarballsOf(body) ?? []).map((tarball) => new URL(tarball, url).href);
  if (tarballs.length === 0) return [failing(metadataCheck, "its answer has no versions"), skipping(tarballCheck, "no metadata to take a tarball's URL from")];
  const elsewhere = tarballs.filter((tarball) => !tarball.startsWith(`${base}-/tarball/`));
  const metadata = elsewhere.length === 0 ? passing(metadataCheck) : failing(metadataCheck, `tarballs are at ${elsewhere.join(", ")}: the page would fetch them from the registry itself`);
  const answer = await asked(tarballs[0] ?? "");
  const tarball = "error" in answer ? failing(tarballCheck, `the page couldn't fetch it: ${answer.error}`) : answer.status === 200 ? passing(tarballCheck) : failing(tarballCheck, `it answered ${String(answer.status)}`);
  return [metadata, tarball];
}

/** An origin no frame may load from, for the `frame-src` check: `.invalid` never resolves. */
const ELSEWHERE = "https://frame-src.compmd-check.invalid/";

/**
 * Whether the page's policy refuses a frame of another origin than the frames' (`frame-src`), which is what keeps a
 * frame that navigates itself from carrying data elsewhere in its URL (docs/running-components-in-the-sandbox.md,
 * decision 10): the page's `frame-src` governs every navigation of its frames, theirs included.
 */
async function framesConfined(container: HTMLElement, ms: number): Promise<Outcome> {
  const check = "the page's `frame-src` keeps frames to the frames' origin";
  /** Set by the browser's report, which the type checker can't see coming. */
  const seen = { refused: false };
  const violated = (event: SecurityPolicyViolationEvent) => {
    if (event.effectiveDirective === "frame-src" && event.blockedURI.startsWith(new URL(ELSEWHERE).origin)) seen.refused = true;
  };
  document.addEventListener("securitypolicyviolation", violated);
  const frame = sandboxedFrame(document, "frame-src check");
  frame.style.display = "none";
  frame.src = ELSEWHERE;
  container.append(frame);
  await until(() => seen.refused, ms);
  frame.remove();
  document.removeEventListener("securitypolicyviolation", violated);
  return seen.refused ? passing(check) : failing(check, "a frame of another origin wasn't refused: the page's policy needs `frame-src` naming the frames' origin (`cspFor`), or a frame that navigates itself can take data there");
}

/** What the probe's frame reports, as checks. */
function framed(seen: ProbeReport | undefined, hostApi: readonly string[], webkitIpc: "absent" | "guarded"): Outcome[] {
  const check = (name: string, ok: (seen: ProbeReport) => boolean, failure: (seen: ProbeReport) => string): Outcome =>
    seen === undefined ? failing(name, "the probe didn't report: its strict frame didn't load or run") : ok(seen) ? passing(name) : failing(name, failure(seen));
  const handler =
    webkitIpc === "guarded"
      ? check("a strict frame's WebKit `ipc` message handler, if any, is the host's to guard", () => true, () => "")
      : check("a strict frame has no WebKit `ipc` message handler", (seen) => !seen.webkitIpc, () => "`window.webkit.messageHandlers.ipc` is there, which no policy governs");
  return [
    check("a strict frame's origin is opaque", ({ origin }) => origin === "null", ({ origin }) => `its origin is ${origin}`),
    check("a strict frame's `fetch` is refused", ({ fetchRefused }) => fetchRefused, () => "it fetched the frames' own document"),
    handler,
    ...hostApi.map((name) => check(`a strict frame has no \`${name}\``, (seen) => seen.hostApi[name] === false, () => `\`${name}\` is there: a frame's code could reach the host`)),
  ];
}

/** A leaf of the component `name`, with `params`, its input `result` bound to `input`. */
function leaf(name: string, params: Readonly<Record<string, unknown>>, input?: string): ExpandedComponent {
  const given = Object.entries(params).map(([key, value]) => ({ key, breakpoint: null, value }));
  return { type: "componentLeaf", name, params: [...given, ...(input === undefined ? [] : [{ key: "result", breakpoint: null, value: "", input }])], fallback: [{ type: "text", value: `${name}'s fallback` }] };
}

/**
 * Runs the check in the host's page: draws its document in `container`, in host mode, and asks the host for the
 * frames' files, and reports what passed and what failed. An adapter turns the report into an exit code or a test.
 *
 * @example
 * import { sandbox } from "virtual:compmd";
 * const report = await runCheck({ container, frames: sandbox.frames, modules: sandbox.modules, hostApi: ["__TAURI_INTERNALS__"], packs: [{ place, params }] });
 * if (!report.ok) console.error(report.message);
 */
export async function runCheck(options: CheckOptions): Promise<CheckReport> {
  const origin = options.origin ?? givenOrigin();
  if (origin === undefined) return report([failing("the bundle has an origin", "neither the options nor the host's adapter (`__COMPMD__`) give one")]);
  const at = new URL(origin.replace(/\/*$/, "/"), location.href);
  const base = new URL(options.frames, at).href;
  const hostApi = options.hostApi ?? [];
  const ms = options.timeout ?? 30_000;

  const served = await Promise.all([servedFile(`${base}strict.html`), servedFile(`${base}runtime.js`), servedFile(`${base}${PLAYER_PAGE}`, PLAYER_HEADERS)]);
  // A refusal comes at once; a page that lets the frame go has nothing to wait for.
  const confined = await framesConfined(options.container, Math.min(ms, 2000));
  const outside = await Promise.all([refused(new URL(NO_BUILD, at).href), refused(`${base}not-a-file-of-the-frames.js`)]);
  const proxy = options.registry ? await proxied(new URL("registry/", at).href, options.registry.pack) : [skipping("the `registry/` proxy", "the adapter named no pack its registries have (`registry`)")];

  // The packs' modules, asked of the host: each must come by its URL, not as code.
  const byUrl = new Map<string, boolean>();
  const modules: BundleModuleSource = (module) => {
    const given = options.modules?.(module);
    byUrl.set(`${module.pack}@${module.version}/${module.path}`, given !== undefined && !("code" in given));
    return given;
  };
  const packs = options.packs ?? [];
  const components: HostComponent[] = [
    { name: "probe", language: "js", code: probeCode(hostApi), trust: { level: "strict" } },
    ...packs.map(({ place }, i): HostComponent => ({ name: `pack-${String(i)}`, language: "js", code: "", trust: { level: "strict" }, module: place })),
  ];
  const tree: ExpandedRoot = {
    type: "root",
    children: [
      { type: "code", lang: "rust", meta: null, value: 'fn main() {\n    println!("the check");\n}' },
      leaf("probe", { url: `${base}strict.html` }, "seen"),
      ...packs.map(({ params }, i) => leaf(`pack-${String(i)}`, params ?? {})),
    ],
    inputs: { seen: { type: "string", value: "" } },
  };
  const view = createSandbox({ origin, frames: options.frames, modules, page: "host" }).open(options.container, { components });
  const observation = view.observe(() => undefined);
  const errors: ViewEvents["error"][] = [];
  let seenValue: unknown;
  view.on("error", (error) => errors.push(error));
  view.on("set", ({ input, value }) => {
    if (input === "seen") seenValue = value;
  });
  view.render(tree);

  const mounted = (name: string) => observation.events.some((event) => event.type === "mounted" && event.component === name && event.frame !== "");
  // Tokens inside the block's lines: each line is a span (`.compmd-line`) before it is highlighted too.
  const highlighted = () => (options.container.querySelector("pre code.language-rust")?.querySelectorAll(".compmd-line > span").length ?? 0) > 1;
  await until(() => (seenValue !== undefined && highlighted() && packs.every((_pack, i) => mounted(`pack-${String(i)}`))) || errors.length > 0, ms);

  const frames = [...options.container.querySelectorAll("iframe")].map((frame) => frame.src);
  const drawn: Outcome[] = [
    frames.length > 0 && frames.every((src) => src.startsWith(base)) ? passing("a strict frame loads from the origin") : failing("a strict frame loads from the origin", `the frames are ${JSON.stringify(frames)}, not under ${base}`),
    ...framed(seenOf(seenValue), hostApi, options.webkitIpc ?? "absent"),
    highlighted() ? passing("a code block is highlighted") : failing("a code block is highlighted", "the Rust block has no tokens: the page didn't load the frames' `highlight.js` (does its policy allow `script-src` to the frames?)"),
    ...packs.map(({ place }, i): Outcome => {
      const name = `\`${place.pack}@${place.version}/${place.path}\``;
      const check = `${name} loads by its URL and draws`;
      const problem = errors.find(({ component }) => component === `pack-${String(i)}`);
      if (byUrl.get(`${place.pack}@${place.version}/${place.path}`) === false) return failing(check, "the host has no URL for it");
      if (problem) return failing(check, problem.message);
      return mounted(`pack-${String(i)}`) ? passing(check) : failing(check, "it didn't mount in its frame");
    }),
  ];
  const other = errors.filter(({ component }) => !/^pack-\d+$/.test(component));
  return report([...served, ...outside, confined, ...proxy, ...drawn, ...(other.length > 0 ? [failing("the check's document draws without errors", other.map(({ component, message }) => `${component}: ${message}`).join("; "))] : [])]);
}

/** The report of `outcomes`. */
function report(outcomes: readonly Outcome[]): CheckReport {
  const failed = outcomes.filter((outcome) => outcome.failure !== undefined).map(({ check, failure }) => `${check}: ${failure ?? ""}`);
  const skipped = outcomes.filter((outcome) => outcome.skipped !== undefined).map(({ check, skipped }) => `${check}: ${skipped ?? ""}`);
  const passed = outcomes.filter((outcome) => outcome.failure === undefined && outcome.skipped === undefined).map(({ check }) => check);
  return { ok: failed.length === 0, passed, failed, skipped, message: failed.length === 0 ? `passed: ${passed.join("; ")}` : `failed: ${failed.join("; ")}` };
}
