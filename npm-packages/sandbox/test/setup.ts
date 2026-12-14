// The browser tests' servers, in Node before the tests: the frame documents as a host serves them, from an origin of
// their own, and two probes that record every request made to them, one a permissive pack may reach and one it may
// not. A test asks a probe what reached it.

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, extname, join, normalize } from "node:path";
import type { TestProject } from "vitest/node";
import { buildFrames } from "../src/build/frames.ts";
import { CONTRACT_HEADERS, contractHeadersOf } from "../src/check/contract.ts";
import { compile } from "../src/frame/compile.ts";
import { AHEAD_JSX, AHEAD_SVELTE } from "./fixtures/ahead.ts";
import { CHECK_HASH } from "./fixtures/hosts.ts";

declare module "vitest" {
  interface ProvidedContext {
    /** Where the frame documents are served, a folder of their server, ending in `/`. */
    frames: string;
    /** Frame documents whose runtime isn't there: each frame of theirs never says it is ready. */
    missing: string;
    /** Frame documents whose policy refuses their own runtime, as WebKit's `'self'` on a custom scheme did. */
    refused: string;
    /** A probe a permissive pack may be given. */
    allowed: string;
    /** A probe no frame may reach. */
    denied: string;
    /**
     * Hosts serving the frames in the bundle's layout, `<host>/frames/${CHECK_HASH}/` and `<host>/packs/`, one per
     * folder: `good/` serves the contract; `loose/` without its headers; `boxed/` the player page with the frames'; `lax/` answers 200 for any path; `plain/`
     * has no `highlight.js`; `open/` serves frames whose policy lets them fetch. `good/` serves a `registry/` proxy
     * with `@kit/drawn`; `unrewritten/`, one that leaves the registry's tarball URL.
     */
    hosts: string;
  }
}

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "test/.frames");
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };
/** How long the server holds back `packs/held.js`, in milliseconds. */
const HELD_MS = 1500;
/** An image of 4 by 4 pixels. */
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="teal"/></svg>';

/** Every request a server got: its path with its query. */
type Hits = string[];

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}/`);
    });
  });
}

/** Answers `…/hits` with what it got; records everything else. */
function recording(hits: Hits, respond: (path: string, answer: (status: number, body?: string | Buffer, type?: string) => void) => void): Server {
  return createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const answer = (status: number, body?: string | Buffer, type = "text/plain") =>
      response.writeHead(status, { "access-control-allow-origin": "*", "content-type": type }).end(body);
    if (url.pathname.endsWith("/hits")) return answer(200, JSON.stringify(hits), "application/json");
    hits.push(url.pathname + url.search);
    respond(normalize(decodeURIComponent(url.pathname)), answer);
  });
}

/** `path` with its escapes decoded; `undefined` when one is broken. */
function decodedPath(path: string): string | undefined {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

/**
 * A `registry/` proxy's answer to `path` on `host`, which has `@kit/drawn` at 1.0.0: `good/`'s passes its metadata on
 * with its tarball's URL its own and the tarball through; `unrewritten/`'s leaves the registry's URL. `undefined` for
 * any other host or path, and for a path that isn't escaped as a URL's is.
 */
function proxyAnswer(host: string, path: string): { body: string; type: string } | undefined {
  if (host !== "good" && host !== "unrewritten") return undefined;
  if (path === "registry/-/tarball/@kit/drawn/1.0.0") return { body: "a tarball", type: "application/octet-stream" };
  // Decoded, as a proxy reads it: a browser may send the name's `/` as `%2f`, `%2F` or itself.
  if (decodedPath(path) !== "registry/@kit/drawn") return undefined;
  const tarball = host === "good" ? `/${host}/registry/-/tarball/@kit/drawn/1.0.0` : "https://registry.compmd-check.invalid/@kit/drawn/-/drawn-1.0.0.tgz";
  return { body: JSON.stringify({ name: "@kit/drawn", versions: { "1.0.0": { version: "1.0.0", dist: { tarball } } } }), type: "application/vnd.npm.install-v1+json" };
}

/**
 * The hosts the check is tried on: each serves `sandbox` (or, for `open/`, `open`) at `frames/${CHECK_HASH}/` and its
 * `packs/` at `packs/`, as its folder says it breaks the contract; `good/` and `unrewritten/` serve `registry/` too.
 */
function hostsServer(sandbox: string, open: string): Server {
  const lowered = (headers: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]));
  return createServer((request, response) => {
    const [, host = "", ...parts] = new URL(request.url ?? "/", "http://localhost").pathname.split("/");
    const path = parts.join("/");
    const frames = `frames/${CHECK_HASH}/`;
    const proxied = proxyAnswer(host, path);
    if (proxied) return response.writeHead(200, { "access-control-allow-origin": "*", "content-type": proxied.type }).end(proxied.body);
    const refuse = () => response.writeHead(host === "lax" ? 200 : 404, { "access-control-allow-origin": "*", "content-type": "text/plain" }).end("not a file of the frames or packs this host serves");
    const file = path.startsWith(frames) ? join(host === "open" ? open : sandbox, path.slice(frames.length)) : path.startsWith("packs/") ? join(sandbox, path) : undefined;
    if (file === undefined || parts.includes("..") || (host === "plain" && path.endsWith("highlight.js"))) return refuse();
    const headers = host === "loose" ? { "access-control-allow-origin": "*" } : lowered(host === "boxed" ? CONTRACT_HEADERS : contractHeadersOf(path));
    readFile(file).then((body) => response.writeHead(200, { ...headers, "content-type": TYPES[extname(file)] ?? "text/plain" }).end(body), refuse);
  });
}

/** The compiled-ahead modules, by file name: compiled as a frame compiles them, a Svelte one's styles exported. */
async function compiledAhead(): Promise<[string, string][]> {
  const { code: jsx } = await compile({ name: "ahead", language: "jsx", code: AHEAD_JSX });
  const svelte = await compile({ name: "dial", language: "svelte", code: AHEAD_SVELTE });
  return [
    ["ahead.jsx.js", jsx],
    ["dial.svelte.js", `${svelte.code}\nexport const css = ${JSON.stringify(svelte.css ?? "")};\n`],
  ];
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const frameHits: Hits = [];
  // The frame documents and their files; the frames have an opaque origin, so everything they load is cross-origin.
  const frames = recording(frameHits, (path, answer) => {
    // A module held back, as a frame's code is on a cold load: its use shows its fallback until it comes.
    const held = basename(path) === "held.js" ? HELD_MS : 0;
    setTimeout(() => {
      readFile(join(OUT, path)).then(
        (body) => {
          answer(200, body, TYPES[extname(path)] ?? "text/plain");
        },
        () => {
          answer(404);
        },
      );
    }, held);
  });
  // A probe's `.svg` is an image, so a page's image from another origin can be one of the probes'.
  const probed = (path: string, answer: (status: number, body?: string, type?: string) => void) => {
    if (extname(path) === ".svg") answer(200, SVG, "image/svg+xml");
    else answer(200, "probed");
  };
  const probes = [recording([], probed), recording([], probed)];
  const base = await listen(frames);
  const [allowed, denied] = await Promise.all(probes.map(listen));
  await rm(OUT, { recursive: true, force: true });
  // In a folder of the server, as a host serves them: what the frame documents load must be relative to them.
  const SANDBOX = join(OUT, "sandbox");
  await buildFrames({ out: SANDBOX, from: join(ROOT, "dist/frames") });
  await mkdir(join(SANDBOX, "packs"), { recursive: true });
  // Frames that never load their runtime: one without it, one whose policy refuses it.
  await buildFrames({ out: join(OUT, "missing"), from: join(ROOT, "dist/frames") });
  await rm(join(OUT, "missing/runtime.js"));
  const REFUSED = join(OUT, "refused");
  await buildFrames({ out: REFUSED, from: join(ROOT, "dist/frames") });
  for (const document of ["strict.html", "permissive.html"]) {
    const text = await readFile(join(REFUSED, document), "utf8");
    await writeFile(join(REFUSED, document), text.replace("script-src 'self'", "script-src"));
  }
  // A host's page in a sandboxed frame of its own, from the frames' server, beside the frame documents.
  const { build } = await import("vite");
  await build({
    configFile: false,
    root: ROOT,
    logLevel: "warn",
    resolve: { conditions: ["browser"] },
    base: "./",
    build: {
      outDir: join(SANDBOX, "host"),
      emptyOutDir: true,
      copyPublicDir: false,
      rolldownOptions: { input: { host: join(ROOT, "test/fixtures/sandboxed-host.ts") }, output: { format: "es", entryFileNames: "[name].js", chunkFileNames: "[name]-[hash].js" } },
    },
  });
  await writeFile(join(SANDBOX, "host/host.html"), '<!doctype html>\n<html lang="en"><head><meta charset="utf-8" /><script type="module" src="./host.js"></script></head><body></body></html>\n');
  // A pack's built module, which sets the input `result` when it mounts.
  await writeFile(join(SANDBOX, "packs/built.js"), 'export default function mount(target, { set }) { target.textContent = "built"; set("result", JSON.stringify("built module")); }\n');
  // A pack's source components compiled ahead, as `@compmd/vite` writes them: a Svelte one's styles in its `css` export.
  for (const [file, compiled] of await compiledAhead()) await writeFile(join(SANDBOX, "packs", file), compiled);
  // A pack's built module the server holds back (`HELD_MS`), which draws `held`.
  await writeFile(join(SANDBOX, "packs/held.js"), 'export default function mount(target) { target.textContent = "held"; }\n');
  // A pack's built module that draws and sets nothing, as a host's check draws one.
  await writeFile(join(SANDBOX, "packs/drawn.js"), 'export default function mount(target) { target.textContent = "drawn"; }\n');
  // Frames whose strict policy lets them fetch anything, for the check to catch.
  const OPEN = join(OUT, "open");
  await buildFrames({ out: OPEN, from: join(ROOT, "dist/frames") });
  const strict = await readFile(join(OPEN, "strict.html"), "utf8");
  await writeFile(join(OPEN, "strict.html"), strict.replace("default-src 'none'", "default-src * 'unsafe-inline'"));
  const hosts = hostsServer(SANDBOX, OPEN);
  project.provide("hosts", await listen(hosts));
  project.provide("frames", `${base}sandbox/`);
  project.provide("missing", `${base}missing/`);
  project.provide("refused", `${base}refused/`);
  project.provide("allowed", allowed ?? "");
  project.provide("denied", denied ?? "");
  return async () => {
    await Promise.all(
      [frames, hosts, ...probes].map(
        (server) =>
          new Promise((resolve) => {
            server.close(resolve);
            server.closeAllConnections();
          }),
      ),
    );
  };
}
