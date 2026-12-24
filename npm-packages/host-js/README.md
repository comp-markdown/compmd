# @compmd/host

The serving contract of a [CompMD](https://compmd.dev/) host over the Fetch API: `respond(request)` answers with a bundle's frames and the packs the bundle or a store holds, with the headers that sandbox them, and refuses anything else, saying why. For workers, Node, and dev servers: `@compmd/vite`'s dev server serves its bundle with it. What a request asks for, and the headers, are decided by `compmd-host`, the same contract in Rust, compiled to WebAssembly (77 KB): this package only reads the file and makes the `Response`, so the two can't drift, and both run [the same cases](https://github.com/comp-markdown/compmd/tree/main/crates/host/fixtures/respond) ([hosting](https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md), decisions 1 and 8).

```ts
import { folderBundle, respond } from "@compmd/host/node"; // in Node: loads the WebAssembly from its file

const bundle = await folderBundle("dist/compmd"); // what @compmd/vite or buildBundle wrote
// on the bundle's origin, with any prefix it is mounted under stripped first
const answer = await respond(request, bundle);   // a Response
```

**What it answers**, and nothing else:

- only `GET`; any other method is `405`, with why in plain text;
- `/frames/<hash>/<path>`, with the bundle's hash, and `/packs/<release>/<path>` (`/packs/@kit/mermaid@1.2.0/dist/mermaid.js`) of a pack the bundle's manifest lists or `store` holds, each part percent-decoded first (`my%20chart.js` is `my chart.js`), where a path has no empty, `.` or `..` part, decoded or not; anything else, the manifest included, is `404`, with why; every refusal readable from any origin (`Access-Control-Allow-Origin: *`);
- each file with `Content-Security-Policy: sandbox allow-scripts`, `Access-Control-Allow-Origin: *` (frames are opaque origins), `Access-Control-Expose-Headers: *`, `X-Content-Type-Options: nosniff`, its type by extension, and `Cache-Control: max-age=31536000, immutable` (a frame's path names its build, a pack's its version).

**The WebAssembly** loads once, by itself, on the first `respond` (a load that fails is tried again by the next request): from its file next to the package's code, which a browser or a worker that serves the package's files fetches. In Node, import from `@compmd/host/node`, which reads it from its file as it is imported (Node's `fetch` reads no `file:` URL). A worker that bundles its modules imports `@compmd/host/compmd_host_wasm_bg.wasm` and gives it with `initSync({ module })` before the first request.

**A bundle elsewhere** (a worker's assets, a key-value store) is any `Bundle`: its frames' `hash`, the other builds' `moreHashes` (the manifest's `moreFrames`; without them only `hash` is served), `frameFile(path, hash)` and `packFile(place)`, the files of packs it holds. **A store** of packs fetched later, such as from a registry, is a `Store`, `file(place)`, asked when the bundle hasn't the pack. A `Place` is the processor's: `{ pack, version, path }`. `folderBundle` reads the manifest as `compmd-host` does, and refuses one of another format, or with a frames' hash or a name that isn't one, saying why.

**A project** is read as `compmd-project` reads it, with `@compmd/host/project`, for a build such as `@compmd/vite`'s: `configOf(folder, files)` and `readConfig(value, source)`, the configuration checked; `installedPacks(root, files)` and `folderPacks(keys, folder, files)`, the packs found; `integrities` and `lockFileOf`, the lock file's; `rootOf`, a document's root folder. `files` is the host's file system, `{ text(path), isDir(path) }`. In Node the module loads the first time one is used; in a page or a worker, `init()` first.

It shares its version with the other `@compmd` packages ([how releases work](https://github.com/comp-markdown/compmd/blob/main/docs/releases.md)).

**Versions:**
- **1.1.0:** on the processor's 1.1.0; nothing else changed.
- **1.2.0:** the configuration's `embeds`, `open` by default or `confirm`, and `unlistedTrust`, the trust it gives CompMD's player and post packs when the configuration doesn't list them; on the processor's 1.2.0.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** on the processor's 1.0.0. `respond` serves every frames' build a bundle's manifest names (`moreFrames`), and `folderBundle` reads them. `libraryPacks(root, files)` gives the library packs a project's installed packs need, installed where Node finds them. Breaking, for a `Bundle` written by hand: `frameFile(path, hash)` takes the build's hash, and `moreHashes` names the other builds. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** on the processor's 0.20.0. `readConfig`: a permissive pack's `network` takes `https://*.example.com`, every subdomain of a host, and `https:`, every HTTPS origin, beside origins (spec §15); a wildcard is a whole first label, after `https://` only.
- **0.19.0:** on the processor's 0.19.0; nothing else changed.
- **0.18.0:** on the processor's 0.18.0; nothing else changed.
- **0.17.0:** on the processor's 0.17.0. Breaking: `@compmd/host/registry`'s `Needed` is `MissingPack` and `Resolved` `ResolvedPacks`, as the crate names them.
- **0.16.0:** the release's version, on the processor's 0.16.0; nothing else changed.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before). `ProjectConfig.editor.objectTypes`, the file of a host's object types for an editor. `ProjectConfig.basics`, whether every document gets `@compmd/basics`, the components the sandbox ships: `true` unless the configuration says `"basics": false`. A `package.json` whose `compmd` object has a pack's keys (`document`, `category`, `demo`, `preview`, …) describes a pack, and is no configuration (`holdsConfig`). On the processor's 0.15.0.
- **0.14.0:** the release's version; nothing else changed.
- **0.13.0:** the release's version; nothing else changed.
- **0.12.0:** `@compmd/host/project`, reading a project with `compmd-project`, in the same module; `@compmd/host/registry`, the registry rules' `Resolution` as `compmd-host` decides it, with `loaded`, `answeredVersions` and `offOrigin`, for `@compmd/registry`.
- **0.11.0:** request paths are percent-decoded, part by part, before they are read; a `Place` is `{ pack, version, path }`, as the processor has it (breaking: `{ release, path }` before); `folderBundle` checks the manifest as `compmd-host` does; a WebAssembly load that fails is tried again.
- **0.10.0:** the same as 0.9.0.
- **0.9.0:** the same as 0.8.0.
- **0.8.0:** the first version: `respond`, `compmd-host`'s decision as WebAssembly, with `init` and `initSync`, and `@compmd/host/node`'s `folderBundle`. (`0.0.0` is a placeholder with no code.)

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/host`: `respond`, the serving contract over the Fetch API, with `init` and `initSync` and the `Bundle` and `Store` it reads.
- `@compmd/host/node`: the same in Node, which loads the WebAssembly from its file, with `folderBundle`.
- `@compmd/host/project`: a project read as `compmd-project` reads it: its configuration, its packs, its lock file.
- `@compmd/host/registry`: the registry rules' `Resolution` as `compmd-host` decides it, for `@compmd/registry`.
- `@compmd/host/compmd_host_wasm_bg.wasm`: the WebAssembly module, for a bundler or server that needs its URL.
