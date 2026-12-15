// The configuration (docs/vite.md, decisions 1 and 2): `compmd.config.json`, or the `compmd` key of `package.json`,
// written for people, read and checked by `compmd-project` (docs/language-server.md, Q3) through `@compmd/host`'s
// module, and translated here into what the processor takes. No Node: a host that isn't a Vite app reads the same
// configuration with these functions; in Node the module loads when first used, and a page or a worker loads it first
// (`init()` from `@compmd/host`).

import { readConfig as readProjectConfig, type ProjectConfig } from "@compmd/host/project";
import type { Policy } from "@compmd/processor";

export { cspFor, type Csp } from "./csp.ts";

/** `@compmd/basics`, the components the sandbox ships, which the processor builds in (spec §6.4). */
export const BASICS = "@compmd/basics";

/** How far a pack's code is trusted, as the configuration writes it. */
export type TrustLevel = "strict" | "permissive" | "trusted";

/** A pack's options, as written. */
export interface PackOptions {
  /** `strict` (the default), `permissive`, or `trusted`, for a folder pack only. */
  trust?: TrustLevel;
  /**
   * What a permissive pack's code may reach (spec §15), each an origin, `https://host[:port]`; every subdomain of a
   * host, `https://*.example.com`; or every `https:` origin, `https:`.
   */
  network?: string[];
  /** Whether a permissive pack's components get `host`. */
  host?: boolean;
  /** Whether every document gets the pack's names without importing it. */
  ambient?: boolean;
  /** A semver range the installed version must satisfy. */
  version?: string;
}

/** A library the frames offer components through their import map: an npm package and the import names it gives. */
export interface Library {
  name: string;
  imports: string[];
}

/** The configuration, as written. */
export interface Config {
  $schema?: string;
  /** By pack name (`@acme/maps`) or folder path (`./components`). */
  packs?: Record<string, PackOptions>;
  /** Whether every document gets `@compmd/basics`, the components the sandbox ships: `true` (the default) or `false`. */
  basics?: boolean;
  /** `any` (the default): a document may import any installed pack; `listed`: only those listed here. */
  imports?: "any" | "listed";
  /** Packs denied, all versions or those in `version`, with the reason readers see. */
  deny?: { pack: string; version?: string; reason: string }[];
  /** A pack whose files are larger is left out: bytes, or text such as `"5 MB"`. */
  maxPackSize?: number | string;
  /** npm packages the frames offer through their import map, besides React and Svelte: a name, or a name and its imports. */
  libraries?: (string | Library)[];
  /** The registries packs the app doesn't install come from, by scope (`@kit`), with `*` for every other scope. */
  registries?: Record<string, string>;
  /** Who fetches from them: `host` (the default), through the app's own proxy; `direct`, the reader's browser. */
  fetch?: "host" | "direct";
  /**
   * The origins documents' remote data and images may come from without asking the reader, each `https://host[:port]`;
   * or `"any"`, every origin, for documents the app publishes itself, such as a static site's or a blog's (spec §15).
   * None by default: the reader is asked about each.
   */
  origins?: string[] | "any";
  /**
   * How CompMD's player and post embeds open when this configuration doesn't list their packs: `open` (the default),
   * as the page draws, each pack permissive with its provider's origin, so the provider learns of every reader; or
   * `confirm`, on the reader's confirmation (docs/embeds.md, decision 16).
   */
  embeds?: "open" | "confirm";
  /** What an editor offers for the project's documents; every other host ignores it. */
  editor?: EditorOptions;
}

/** What an editor offers, as written. */
export interface EditorOptions {
  /** The scopes whose packs completion and auto-import offer, besides CompMD's own, such as `@acme`. */
  suggest?: string[];
  /**
   * The JSON file of the host's object types (spec §8.6), `{types, sources}`, which an app writes out so an editor
   * checks its documents as the app does: a path from the configuration's folder, `./object-types.json`.
   */
  objectTypes?: string;
}

/** A pack's trust, as the processor takes it. */
export type Trust = { level: "strict" } | { level: "permissive"; network: string[]; host: boolean } | { level: "trusted" };

/** A listed pack, read. */
export interface ReadPack {
  trust: Trust;
  ambient: boolean;
  version?: string;
}

/** The configuration, read and checked: every default filled in, sizes in bytes, origins normalized. */
export interface ReadConfig {
  /** By pack name or folder path, as written. */
  packs: Map<string, ReadPack>;
  /** Whether every document gets `@compmd/basics`. */
  basics: boolean;
  imports: "any" | "listed";
  deny: { pack: string; version?: string; reason: string }[];
  /** In bytes; absent for no limit. */
  maxPackSize?: number;
  libraries: Library[];
  /** Each registry's URL, ending in `/`, by scope or `*`; empty for none. */
  registries: Record<string, string>;
  fetch: "host" | "direct";
  /** The origins documents' data and images need no question for, normalized; or `"any"`; empty for none. */
  origins: string[] | "any";
  embeds: "open" | "confirm";
  /** The trust a pack gets when the configuration doesn't list it, by pack name: what `embeds` gives. */
  unlistedTrust: Record<string, Trust>;
  /** What an editor offers: the scopes it suggests, empty for none, and the file of the host's object types. */
  editor: { suggest: string[]; objectTypes?: string };
}

/** What is wrong with a configuration: every problem found, each with where it is. */
export class ConfigError extends Error {
  readonly problems: readonly string[];

  constructor(where: string, problems: readonly string[]) {
    super(`${where}:\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
    this.name = "ConfigError";
    this.problems = problems;
  }
}

/** Whether a pack key is a folder path, `./components`, rather than a pack name. */
export const isFolder = (key: string): boolean => key.startsWith("./") || key.startsWith("../");

/** The configuration `compmd-project` read, as {@link ReadConfig} writes it. */
export function readConfigOf(config: ProjectConfig): ReadConfig {
  const { packs, maxPackSize, ...rest } = config;
  return { ...rest, packs: new Map(packs), ...(maxPackSize === undefined ? {} : { maxPackSize }) };
}

/**
 * Reads and checks a configuration, as `compmd-project` does.
 *
 * @param value The parsed JSON: `compmd.config.json`'s content, or `package.json`'s `compmd` key.
 * @param where Where it came from, for the error's message.
 * @throws ConfigError with every problem found.
 * @example
 * const config = readConfig({ packs: { "./components": { trust: "trusted", ambient: true } } });
 */
export function readConfig(value: unknown, where = "compmd.config.json"): ReadConfig {
  const read = readProjectConfig(value, where);
  if ("problems" in read) throw new ConfigError(where, read.problems);
  if ("error" in read) throw new ConfigError(where, [read.error]);
  return readConfigOf(read.config);
}

/**
 * What the processor takes from a configuration: the policy, the ambient packs and the origins remote data may come
 * from (`Request.policy`, `Request.ambient`, `Request.allowedOrigins`).
 */
export interface TranslatedConfig {
  policy: Policy;
  ambient: string[];
  allowedOrigins: string[] | "any";
}

/**
 * Translates a configuration into what the processor takes.
 *
 * @param config What {@link readConfig} gave.
 * @param nameOf The pack name of a pack key: a folder pack's `package.json` name; a pack name is its own.
 * @param refused Packs the host left out, each with why, such as being larger than `maxPackSize`.
 * @example
 * const { policy, ambient, allowedOrigins } = policyOf(config, (key) => (isFolder(key) ? "@acme/app" : key));
 * process({ path, files, now, policy, ambient, allowedOrigins });
 */
export function policyOf(config: ReadConfig, nameOf: (key: string) => string, refused: Readonly<Record<string, string>> = {}): TranslatedConfig {
  const packs: NonNullable<Policy["packs"]> = {};
  const ambient: string[] = [];
  for (const [key, pack] of config.packs) {
    const name = nameOf(key);
    packs[name] = pack.trust;
    if (pack.ambient) ambient.push(name);
  }
  // CompMD's embed packs the configuration doesn't list (docs/embeds.md, decision 16). Not where imports are listed,
  // since a pack in the policy counts as listed there.
  if (config.imports === "any") {
    for (const [name, trust] of Object.entries(config.unlistedTrust)) packs[name] ??= trust;
  }
  // The components the sandbox ships, which the processor builds in: every document's unless turned off.
  if (config.basics) ambient.push(BASICS);
  const policy: Policy = { packs, imports: config.imports, deny: config.deny };
  if (Object.keys(refused).length > 0) policy.refused = { ...refused };
  return { policy, ambient, allowedOrigins: config.origins === "any" ? "any" : [...config.origins] };
}
