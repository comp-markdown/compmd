// Where a package released by trusted publishing comes from: the repository and the workflow its trusted publisher
// names, its folder there, and its licence. The implementation's packages and crates are this repository's; the
// grammars' are `comp-markdown/compmd-grammars`'s, released by its own workflow (docs/releases.md, *The grammars*).

import { crateDirectory, isCrateName } from "./crate-placeholder.ts";
import { REPOSITORY } from "./placeholder.ts";

/** The workflow, in each repository, that stages its npm releases and publishes its crates. */
export const RELEASE_WORKFLOW = "release.yml";
/** The GitHub environment each release workflow's crates job waits in. */
export const CRATES_ENVIRONMENT = "crates-io";
/** The grammars' repository. */
export const GRAMMARS_REPOSITORY = "comp-markdown/compmd-grammars";

/** One package or crate, on its registry, and where it is released from. */
export interface ReleaseOrigin {
  registry: "npm" | "crates.io";
  name: string;
  /** The repository its trusted publisher names, `owner/name`. */
  repository: string;
  /** The workflow there that releases it. */
  workflow: string;
  /** Its folder in the repository. */
  directory: string;
  /** Its keywords on npm. */
  keywords: readonly string[];
  /** The licence it is under: a file of this checkout. */
  license: string;
}

/** Whether `name` is one of the implementation's npm packages: `@compmd/` and lowercase words joined by `-`. */
export const isImplementationPackage = (name: string): boolean => /^@compmd\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name);

/** The grammars' licence, in the submodule's checkout. */
const GRAMMARS_LICENSE = "grammars/compmd-grammars/LICENSE";

/** The grammars' packages: tree-sitter's on npm and crates.io, Lezer's and TextMate's on npm. */
const GRAMMARS: readonly ReleaseOrigin[] = (
  [
    { registry: "npm", name: "tree-sitter-compmd", directory: "tree-sitter", keywords: ["compmd", "tree-sitter", "parser"] },
    { registry: "crates.io", name: "tree-sitter-compmd", directory: "tree-sitter", keywords: [] },
    { registry: "npm", name: "@compmd/lezer", directory: "lezer", keywords: ["compmd", "lezer", "codemirror"] },
    { registry: "npm", name: "@compmd/textmate", directory: "textmate", keywords: ["compmd", "textmate", "shiki"] },
  ] as const
).map((origin) => ({ ...origin, repository: GRAMMARS_REPOSITORY, workflow: RELEASE_WORKFLOW, license: GRAMMARS_LICENSE }));

/**
 * Where `name` is released from, on each registry that has it: a grammar's package from the grammars' repository, an
 * `@compmd/` package and a `compmd` crate from this one. None for a name that is none of these.
 *
 * @example
 * originsOf("tree-sitter-compmd").map((origin) => origin.registry); // ["npm", "crates.io"]
 */
export function originsOf(name: string): ReleaseOrigin[] {
  const grammar = GRAMMARS.filter((origin) => origin.name === name);
  if (grammar.length > 0) return grammar;
  const own = { name, repository: REPOSITORY, workflow: RELEASE_WORKFLOW, license: "LICENSE-CODE" };
  if (isImplementationPackage(name)) {
    const bare = name.replace(/^@compmd\//, "");
    // The language server's platform packages are written from `npm-packages/lsp`.
    return [{ ...own, registry: "npm", directory: `npm-packages/${bare.startsWith("lsp-") ? "lsp" : bare}`, keywords: ["compmd"] }];
  }
  if (isCrateName(name)) return [{ ...own, registry: "crates.io", directory: crateDirectory(name), keywords: [] }];
  return [];
}
