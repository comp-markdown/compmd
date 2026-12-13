// What the plugin knows of an app (docs/vite.md, "What the plugin does"): its configuration, its packs, what the
// processor and the sandbox are given, the files served under `compmd/`, and what the checks found. Node only; the
// plugin turns it into Vite's hooks.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { configOf as projectConfigOf } from "@compmd/host/project";
import { initSync, process as processDocument, type ComponentReader, type Diagnostic, type PackRelease } from "@compmd/processor";
import { initSync as initComponents, readProps } from "@compmd/processor/components";
import { packageFolderOf, type LibraryDefinition } from "@compmd/sandbox/build";
import semver from "semver";
import { ambientClashes } from "./ambient-clashes.ts";
import { ConfigError, isFolder, policyOf, readConfig, readConfigOf, type Library, type ReadConfig, type TranslatedConfig } from "./config.ts";
import { nodeFiles } from "./node-files.ts";
import { mdOf } from "./pack-folder.ts";
import { findLibraryPacks, findPacks, integrities, localComponents, lockFileOf, namesOf, releaseOf, type ComponentFile, type Pack } from "./packs.ts";

/** A trusted component, which the app's own build compiles and the sandbox mounts in the page. */
export interface TrustedComponent {
  /** The name its pack exports it as, which documents and the expanded tree use. */
  name: string;
  /** Its file. */
  file: string;
  /** The binding that mounts it. */
  binding: "react" | "svelte" | "plain";
}

/** A built module, as the sandbox loads it. */
export interface ServedModule {
  /** Its URL path under the bundle's origin: `packs/<name>@<version>/<path>`. */
  path: string;
  /** Its file's hash, `sha384-…`, which the frame's script checks. */
  integrity: string;
}

/** Everything the plugin gives the app. */
export interface App {
  config: ReadConfig;
  packs: Pack[];
  /**
   * The libraries the frames offer components: the configuration's, then the library packs the installed packs need
   * that it doesn't list ([sharing library packs](../../../docs/sharing-library-packs.md), decision 9).
   */
  libraries: Library[];
  /** What the processor takes: `Request.packs`, `ambient` and `policy`. */
  request: TranslatedConfig & { packs: Record<string, PackRelease[]> };
  trusted: TrustedComponent[];
  /** Each built module by its place, `<pack>@<version>/<path>`, as the processor's `HostComponent.module` names it. */
  modules: Record<string, ServedModule>;
  /** What the checks found that doesn't stop the build. */
  warnings: string[];
}

/** What stops the build: problems in the configuration, the packs, or what the processor found in them. */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

/** The bindings by component file language (spec §7.6). */
const BINDINGS: Record<ComponentFile["language"], TrustedComponent["binding"]> = { jsx: "react", tsx: "react", svelte: "svelte", js: "plain", ts: "plain" };

/**
 * The app's configuration: `given`, when the plugin's options give one; else `compmd.config.json` at `root`, or the
 * `compmd` key of its `package.json`; none is an empty configuration.
 *
 * @throws AppError when both files have one, or a file isn't JSON; ConfigError when the configuration is wrong.
 */
export function configOf(root: string, given?: unknown): ReadConfig {
  if (given !== undefined) return readConfig(given, "the plugin's `config`");
  const read = projectConfigOf(root, nodeFiles);
  if ("problems" in read) throw new ConfigError(read.source, read.problems);
  if ("error" in read) throw new AppError(read.error);
  return readConfigOf(read.config);
}

/** A trusted pack's components, by the names its document exports, each with its file and binding. */
export function trustedComponents(pack: Pack): TrustedComponent[] {
  const md = mdOf(pack.files[pack.document] ?? "");
  const local = localComponents(pack, md);
  const exported = (md.export as { names?: unknown } | undefined)?.names;
  const pairs = exported === "*" ? [...local.keys()].map((name): [string, string] => [name, name]) : namesOf(exported);
  return pairs.flatMap(([name, as]) => {
    const file = local.get(name);
    return file ? [{ name: as, file: join(pack.dir, ...file.path.split("/")), binding: BINDINGS[file.language] }] : [];
  });
}

/**
 * Whether `pack` was installed from a registry, so the lock file holds its integrity: its real folder is in a
 * `node_modules`, unlike a folder pack or a workspace package linked into `node_modules`.
 */
const isInstalled = (pack: Pack): boolean => pack.folder === undefined && pack.dir.split(sep).includes("node_modules");

/** `sha384-…` of `bytes`, as a script's `integrity` takes it. */
export const sha384Of = (bytes: string | Uint8Array): string => `sha384-${createHash("sha384").update(bytes).digest("base64")}`;

/** `sha384-…` of the file at `file`. */
const integrityOf = (file: string): string => sha384Of(readFileSync(file));

let processorLoaded = false;

/** Loads the processor's module, once. */
function loadProcessor(): void {
  if (processorLoaded) return;
  initSync({ module: readFileSync(new URL(import.meta.resolve("@compmd/processor/compmd_wasm_bg.wasm"))) });
  processorLoaded = true;
}

let readerLoaded = false;

/** The component reader, its module loaded once. */
function componentReader(): ComponentReader {
  if (!readerLoaded) {
    initComponents({ module: readFileSync(new URL(import.meta.resolve("@compmd/processor/compmd_components_wasm_bg.wasm"))) });
    readerLoaded = true;
  }
  return readProps;
}

/** A diagnostic as a line of the build's output. */
const lineOf = ({ code, message, file, range }: Diagnostic): string => `${file ?? "the check"}:${String(range.start.line)}:${String(range.start.column)}: ${code} ${message}`;

/**
 * Processes each listed pack's document, by importing all of each listed pack in one document (docs/vite.md,
 * decision 7): what's in error stops the build; warnings, and packs left out (F026), are reported. With a `reader`,
 * its host-language components are analysed too (W104), from their sources: `request`'s packs must hold them.
 *
 * @throws AppError with every error.
 */
function checkListedPacks(listed: readonly Pack[], request: App["request"], warnings: string[], reader: ComponentReader | undefined): void {
  if (listed.length === 0) return;
  loadProcessor();
  const imports = listed.map((pack) => `    - from: "${pack.name}@${pack.version}"\n      names: "*"`).join("\n");
  const text = `---\nmd:\n  import:\n${imports}\n---\n`;
  const document = { path: "check.comp.md", files: { "check.comp.md": text }, ...request, now: new Date(0).toISOString() };
  const { diagnostics } = processDocument(document, reader ? { componentReader: reader } : {});
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error" && diagnostic.code !== "F026");
  warnings.push(...diagnostics.filter((diagnostic) => !errors.includes(diagnostic)).map(lineOf));
  if (errors.length > 0) throw new AppError(`the listed packs have errors:\n${errors.map((error) => `- ${lineOf(error)}`).join("\n")}`);
}

/** How much of the app {@link loadApp} looks at. */
export interface LoadOptions {
  /**
   * Whether to analyse the listed packs' components for W104 (default `true`), with the processor's component reader
   * (`@compmd/processor/components`). A caller that only processes documents with the app's `request` leaves it out.
   */
  analysis?: boolean;
  /**
   * The folder whose configuration to read, for a page under `root` with one of its own
   * (docs/vite-per-page-config.md): `root` by default. Its folder packs are relative to it; installed packs are the
   * app's, at `root`.
   */
  folder?: string;
}

/**
 * The libraries the frames offer: the configuration's, then each library pack the installed packs at `root` need that
 * it doesn't list, by its name. A host that serves pack files by URL shares library packs this way (decision 8), so a
 * reader who installs a pack gets the library packs npm installs beside it without listing them (decision 9).
 */
function librariesOf(config: ReadConfig, root: string): Library[] {
  const listed = new Set(config.libraries.map(({ name }) => name));
  const needed = findLibraryPacks(root).filter(({ name }) => !listed.has(name));
  return [...config.libraries, ...needed.map(({ name }) => ({ name, imports: [name] }))];
}

/**
 * `translated` with `libraries` in its policy, each at the version installed at `root`, as the frames will build them:
 * a pack's `peerDependencies` they meet are then no W121 for whoever processes with the request before the frames are
 * built, as a blog does when it writes its posts' pages ([sharing library packs](
 * ../../../docs/sharing-library-packs.md), decision 8). The plugin's own request takes the built frames' libraries.
 */
function withLibraries(translated: TranslatedConfig, libraries: readonly Library[], root: string): TranslatedConfig {
  if (libraries.length === 0) return translated;
  const installed = ({ name }: { name: string }) => {
    const folder = packageFolderOf(name, root) ?? "";
    const { version } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { version: string };
    return { name, version };
  };
  return { ...translated, policy: { ...translated.policy, libraries: libraries.map(installed) } };
}

/**
 * Everything the plugin gives the app at `root`, with the configuration `given` in the plugin's options, if any.
 *
 * @example
 * const { request } = await loadApp(root, undefined, { analysis: false });
 * @throws AppError, ConfigError or PackError, saying what to fix.
 */
export async function loadApp(root: string, given?: unknown, { analysis = true, folder = root }: LoadOptions = {}): Promise<App> {
  const config = configOf(folder, given);
  const folders = [...config.packs.keys()].filter(isFolder);
  const packs = await findPacks(root, folders, folder);
  const byKey = (key: string) => packs.find((pack) => (isFolder(key) ? pack.folder === key : pack.name === key && pack.folder === undefined));
  const problems: string[] = [];
  for (const [key, options] of config.packs) {
    const pack = byKey(key);
    if (!pack) problems.push(`${key} is listed in the configuration, but it isn't installed: \`npm install ${key}\``);
    else if (options.version !== undefined && !semver.satisfies(pack.version, options.version)) problems.push(`${key} is ${pack.version}, which isn't \`${options.version}\` as the configuration asks`);
  }
  for (const library of config.libraries) {
    if (packageFolderOf(library.name, root) === undefined) problems.push(`the library ${library.name} isn't installed: \`npm install ${library.name}\``);
  }
  if (problems.length > 0) throw new AppError(problems.join("\n"));
  const lockFile = lockFileOf(root);
  const locked = integrities(root);
  const refused: Record<string, string> = {};
  const unlocked: string[] = [];
  for (const pack of packs) {
    const integrity = locked.get(`${pack.name}@${pack.version}`);
    if (integrity) pack.integrity = integrity;
    else if (lockFile !== undefined && isInstalled(pack)) unlocked.push(`${pack.name}@${pack.version}`);
    if (config.maxPackSize !== undefined && pack.size > config.maxPackSize) refused[pack.name] = `its files are ${String(pack.size)} bytes, more than the ${String(config.maxPackSize)} this app serves`;
  }
  const libraries = librariesOf(config, root);
  const translated = withLibraries(policyOf(config, (key) => byKey(key)?.name ?? key, refused), libraries, root);
  const trustedPacks = packs.filter((pack) => translated.policy.packs?.[pack.name]?.level === "trusted");
  const releases: Record<string, PackRelease[]> = {};
  for (const pack of packs.filter((pack) => !(pack.name in refused))) (releases[pack.name] ??= []).push(releaseOf(pack, { trusted: trustedPacks.includes(pack) }));
  const request = { ...translated, packs: releases };
  const modules: Record<string, ServedModule> = {};
  for (const pack of packs.filter((pack) => !trustedPacks.includes(pack) && !(pack.name in refused))) {
    for (const component of pack.components.filter(({ language }) => language === "js")) {
      const place = `${pack.name}@${pack.version}/${component.path}`;
      modules[place] = { path: `packs/${place}`, integrity: integrityOf(join(pack.dir, ...component.path.split("/"))) };
    }
  }
  const warnings: string[] = [];
  const listed = packs.filter((pack) => [...config.packs.keys()].some((key) => byKey(key) === pack) && !(pack.name in refused));
  // Component analysis (W104, spec §13.1) reads the trusted packs' sources too, which the request leaves empty.
  const sources: Record<string, PackRelease[]> = {};
  for (const pack of packs.filter((pack) => !(pack.name in refused))) (sources[pack.name] ??= []).push(releaseOf(pack, { trusted: false }));
  if (analysis) checkListedPacks(listed, { ...request, packs: sources }, warnings, componentReader());
  else checkListedPacks(listed, request, warnings, undefined);
  warnings.push(...ambientClashes(request));
  for (const [name, why] of Object.entries(refused)) warnings.push(`${name} is left out: ${why}`);
  // docs/vite.md, V1: the lock file holds every package installed from a registry, so a pack it lacks is a sign the
  // plugin didn't read it right, which would otherwise show only as documents that pin the pack failing to load it.
  for (const pack of unlocked) warnings.push(`${pack} has no integrity in ${relative(root, lockFile ?? root)}, so a document that pins its \`integrity\` won't load it (F035)`);
  return { config, packs, libraries, request, trusted: trustedPacks.flatMap(trustedComponents), modules, warnings };
}

/**
 * The app's request with the frames' runtimes and libraries in its policy (spec §7.6), so the processor reports a
 * runtime they don't have (W102) and a pack's `peerDependencies` they can't meet (W121).
 */
export function requestWith(app: App, definition: LibraryDefinition | undefined): App["request"] {
  if (!definition) return app.request;
  const named = ({ name, version }: { name: string; version: string }) => ({ name, version });
  return { ...app.request, policy: { ...app.request.policy, runtimes: definition.runtimes.map(named), libraries: definition.libraries.map(named) } };
}
