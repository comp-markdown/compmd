// Every place a CompMD release writes its version (RELEASING.md, *Prepare*): the npm packages' and the crates'
// manifests, the crates' dependencies on each other, the lockfiles' entries for the workspace's own crates, the VS Code
// extension's pinned language server, and the release notes each package's README keeps. Listed here so the release
// check names every place still at another version at once, in seconds, rather than a full `cargo make ci` finding
// them one run each (Release 1.0's retrospective, R3).

/** The npm packages that share CompMD's version (RELEASING.md, *What is released*). */
export const NPM_PACKAGES = ["render", "wasm", "sandbox", "registry", "devtools", "host-js", "vite", "pack", "create-pack", "blog", "create-blog", "lsp"] as const;

/** The crates that share CompMD's version, by their folder in `crates/`. */
export const CRATES = ["processor", "pack-types", "macros", "host", "project", "components", "lsp", "tauri"] as const;

/** The lockfiles that hold the workspace's own crates: the repository's, and the Tauri plugin's own workspace. */
export const LOCKFILES = ["Cargo.lock", "crates/tauri/Cargo.lock"] as const;

/** The VS Code extension's manifest, whose `compmdLsp` is the language server's version (`cargo make editor-versions`). */
export const EXTENSION_MANIFEST = "editors/vscode/package.json";

/** A file and what it says: `read` gives a file's text by its path in the repository. */
export type ReadFile = (file: string) => string;

const CARGO_NAME = /^name\s*=\s*"([^"]+)"/m;
const CARGO_VERSION = /^version\s*=\s*"([^"]+)"/m;
const RELEASE_NOTE = /^- \*\*(\d+\.\d+\.\d+):\*\*/m;

/** The manifests' own versions: each npm package's `version`, each crate's `version`. */
function manifestProblems(read: ReadFile, version: string): string[] {
  const npm = NPM_PACKAGES.map((name) => `npm-packages/${name}/package.json`).map((file) => [file, (JSON.parse(read(file)) as { version?: string }).version] as const);
  const crates = CRATES.map((name) => `crates/${name}/Cargo.toml`).map((file) => [file, CARGO_VERSION.exec(read(file))?.[1]] as const);
  return [...npm, ...crates].filter(([, found]) => found !== version).map(([file, found]) => `${file} is at ${found ?? "no version"}`);
}

/** The crates' dependencies on each other, `version = "…"` beside a `path`. */
function dependencyProblems(read: ReadFile, version: string, names: ReadonlySet<string>): string[] {
  return CRATES.map((name) => `crates/${name}/Cargo.toml`).flatMap((file) =>
    read(file)
      .split("\n")
      .flatMap((line, index) => {
        const dependency = /^([\w-]+)\s*=\s*\{.*\bpath\s*=.*\bversion\s*=\s*"=?([^"]+)"/.exec(line) ?? /^([\w-]+)\s*=\s*\{.*\bversion\s*=\s*"=?([^"]+)".*\bpath\s*=/.exec(line);
        const [, crate = "", found = ""] = dependency ?? [];
        return dependency && names.has(crate) && found !== version ? [`${file}:${String(index + 1)} depends on ${crate} ${found}`] : [];
      }),
  );
}

/** The lockfiles' entries for the workspace's own crates: those with no `source`, named as one of `names`. */
function lockfileProblems(read: ReadFile, version: string, names: ReadonlySet<string>): string[] {
  return LOCKFILES.flatMap((file) =>
    read(file)
      .split("[[package]]")
      .filter((entry) => !/^source\s*=/m.test(entry))
      .flatMap((entry) => {
        const name = CARGO_NAME.exec(entry)?.[1];
        const found = CARGO_VERSION.exec(entry)?.[1];
        return name !== undefined && names.has(name) && found !== version ? [`${file} has ${name} ${found ?? "with no version"}`] : [];
      }),
  );
}

/** The extension's pinned language server. */
function extensionProblems(read: ReadFile, version: string): string[] {
  const pinned = (JSON.parse(read(EXTENSION_MANIFEST)) as { compmdLsp?: string }).compmdLsp;
  return pinned === version ? [] : [`${EXTENSION_MANIFEST} pins compmd-lsp ${pinned ?? "nothing"} (and the extension's own version takes its next)`];
}

/** Each README with release notes (`- **x.y.z:**` lines) has one for `version`. */
function releaseNoteProblems(read: ReadFile, version: string): string[] {
  const readmes = [...NPM_PACKAGES.map((name) => `npm-packages/${name}/README.md`), ...CRATES.map((name) => `crates/${name}/README.md`)];
  return readmes.filter((file) => RELEASE_NOTE.test(read(file)) && !read(file).includes(`- **${version}:**`)).map((file) => `${file} has no release note for ${version}`);
}

/**
 * Every place a release writes CompMD's version that isn't at `version`, one line each.
 *
 * @example
 * versionProblems((file) => readFileSync(join(root, file), "utf8"), "1.2.0"); // ["npm-packages/render/package.json is at 1.1.0", …]
 */
export function versionProblems(read: ReadFile, version: string): string[] {
  const names = new Set(CRATES.map((name) => CARGO_NAME.exec(read(`crates/${name}/Cargo.toml`))?.[1] ?? ""));
  return [...manifestProblems(read, version), ...dependencyProblems(read, version, names), ...lockfileProblems(read, version, names), ...extensionProblems(read, version), ...releaseNoteProblems(read, version)];
}
