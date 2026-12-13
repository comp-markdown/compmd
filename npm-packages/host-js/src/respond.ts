// The serving contract (docs/hosting.md, decision 8) over the Fetch API: a bundle's frames and the packs the bundle or
// the store holds, with the headers that sandbox them, and a refusal, saying why, for anything else. What a request
// asks for, and the headers, are compmd-host's decision, as WebAssembly (`src/lib.rs`), so both answer alike; this
// reads the file and makes the Response. Both run the contract's cases (`crates/host/fixtures/respond/`).

import init, { notServed, route } from "../pkg/compmd_host_wasm.js";

/**
 * A pack file's place, as the processor has it (`@compmd/processor`'s modules and images): the pack, `@kit/mermaid`,
 * its version, `1.2.0`, and the file's path in it, `dist/mermaid.js`.
 */
export interface Place {
  pack: string;
  version: string;
  path: string;
}

/** What `respond` serves from: a bundle's frames and the packs it holds (`folderBundle` reads one from a folder). */
export interface Bundle {
  /** The frames' hash, from the bundle's manifest (`frames`). */
  readonly hash: string;
  /**
   * The hashes of the frames' other builds, from the manifest's `moreFrames`: one for each other set of libraries a
   * page's own configuration offers. Without them, only `hash`'s frames are served.
   */
  readonly moreHashes?: readonly string[];
  /** The bytes of the file at `path` of the frames' build `hash` (`hash` or one of `moreHashes`), or `undefined`. */
  frameFile(path: string, hash: string): Promise<Uint8Array | undefined>;
  /** The bytes of a file of a pack the bundle holds (its manifest lists), or `undefined` for any other. */
  packFile(place: Place): Promise<Uint8Array | undefined>;
}

/** Where packs the bundle doesn't hold are kept, such as those a host fetched from a registry. */
export interface Store {
  /** The bytes of a file of a release the store holds, or `undefined` for any other. */
  file(place: Place): Promise<Uint8Array | undefined>;
}

/** What compmd-host decides for a request (`route` in `src/lib.rs`). */
type Answer =
  | { kind: "frame"; hash: string; path: string; headers: Record<string, string> }
  | ({ kind: "pack"; headers: Record<string, string> } & Place)
  | { kind: "refused"; status: number; why: string; headers: Record<string, string> };

/** The module, loaded once: from its file next to this one, unless the host loaded it already (`init`, `initSync`). */
let loading: Promise<unknown> | undefined;

/** Waits for the module; a load that failed (its file not reached) is tried again by the next request (audit B13). */
function loaded(): Promise<unknown> {
  loading ??= init().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/**
 * The answer to `request`: the frames' file or pack file it names, from `bundle` or, for a pack the bundle doesn't
 * hold, from `store`; a `405` for another method than `GET`; a `404` for anything else. Each refusal says why, in
 * plain text, readable from any origin.
 *
 * The paths it answers are `/frames/<hash>/<path>`, for the bundle's `hash` and its `moreHashes`, and
 * `/packs/<release>/<path>`, where a path can't leave its folder. A host mounted under a prefix strips it first. In Node, import `@compmd/host/node`,
 * which loads the WebAssembly from its file; a worker that bundles it gives it with `initSync({ module })` first.
 *
 * @example
 * // a worker
 * export default { fetch: (request) => respond(request, bundle, store) };
 */
export async function respond(request: Request, bundle: Bundle, store?: Store): Promise<Response> {
  await loaded();
  const answer = JSON.parse(route(request.method, new URL(request.url).pathname, JSON.stringify([bundle.hash, ...(bundle.moreHashes ?? [])]))) as Answer;
  if (answer.kind === "refused") return refused(answer);
  const body = answer.kind === "frame" ? await bundle.frameFile(answer.path, answer.hash) : await packFile(bundle, store, { pack: answer.pack, version: answer.version, path: answer.path });
  return body ? new Response(body as Uint8Array<ArrayBuffer>, { status: 200, headers: answer.headers }) : refused(JSON.parse(notServed()) as Answer & { kind: "refused" });
}

/** A pack's file: the bundle's, or the store's for a pack the bundle doesn't hold. */
async function packFile(bundle: Bundle, store: Store | undefined, place: Place): Promise<Uint8Array | undefined> {
  return (await bundle.packFile(place)) ?? (await store?.file(place));
}

/** A refusal, saying why in plain text, to any origin. */
function refused({ status, why, headers }: Answer & { kind: "refused" }): Response {
  return new Response(why, { status, headers });
}
