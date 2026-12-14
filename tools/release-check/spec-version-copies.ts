// The spec version CompMD implements is written once, `compmd::SPEC_VERSION`, and copied where a reader or a pack's
// author sees it: `@compmd/processor`'s constant, create-pack's templates and their docs, and the implementing packages'
// READMEs. Each copy is listed here, with how to find it, so one test checks every copy against the crate's and the
// release check names every copy a new spec version changes (Release 1.0's retrospective, R3).

/** Where `SPEC_VERSION` is defined, relative to the repository, and how to read it. */
export const SPEC_SOURCE = "crates/processor/src/lib.rs";
const SPEC_DEFINITION = /pub const SPEC_VERSION: &str = "([^"]+)";/;

/** A file that copies the spec version, and the pattern whose first group is each copy in it. */
export interface SpecVersionCopy {
  readonly file: string;
  readonly pattern: RegExp;
}

const COMPMD_SPEC = /"spec": "([^"]+)"/g;
const PACKAGE_README = /implements version \*\*([^*]+)\*\* of the/g;

/** Every copy of the spec version outside `SPEC_SOURCE`. A file listed here names it at least once. */
export const SPEC_VERSION_COPIES: readonly SpecVersionCopy[] = [
  { file: "npm-packages/wasm/src/index.ts", pattern: /export const SPEC_VERSION = "([^"]+)";/g },
  { file: "npm-packages/create-pack/template/common/package.json", pattern: COMPMD_SPEC },
  { file: "npm-packages/create-pack/template/library/package.json", pattern: COMPMD_SPEC },
  { file: "npm-packages/create-pack/README.md", pattern: COMPMD_SPEC },
  { file: "docs/create-pack.md", pattern: COMPMD_SPEC },
  { file: "crates/processor/README.md", pattern: /implements the spec's version \*\*([^*]+)\*\*/g },
  { file: "npm-packages/wasm/README.md", pattern: PACKAGE_README },
  { file: "npm-packages/render/README.md", pattern: PACKAGE_README },
  { file: "npm-packages/sandbox/README.md", pattern: PACKAGE_README },
  { file: "npm-packages/registry/README.md", pattern: PACKAGE_README },
];

/**
 * The spec version `SPEC_SOURCE`'s text `source` defines, or `undefined` when it defines none.
 *
 * @example
 * specVersionIn('pub const SPEC_VERSION: &str = "1.1";'); // "1.1"
 */
export function specVersionIn(source: string): string | undefined {
  return SPEC_DEFINITION.exec(source)?.[1];
}

/**
 * What is wrong with the copies against `version`, one line each: a copy of another version, or a file that names none.
 * `read` gives a file's text by its path in the repository.
 *
 * @example
 * specCopyProblems((file) => readFileSync(join(root, file), "utf8"), "1.2"); // ["docs/create-pack.md names spec version 1.1, not 1.2 (compmd::SPEC_VERSION)", …]
 */
export function specCopyProblems(read: (file: string) => string, version: string, copies: readonly SpecVersionCopy[] = SPEC_VERSION_COPIES): string[] {
  return copies.flatMap(({ file, pattern }) => {
    const found = [...read(file).matchAll(pattern)].map((match) => match[1] ?? "");
    if (found.length === 0) return [`${file} doesn't name the spec version (${String(pattern)} matches nothing): list where it does now, in tools/release-check/spec-version-copies.ts`];
    return [...new Set(found.filter((copy) => copy !== version))].map((copy) => `${file} names spec version ${copy}, not ${version} (compmd::SPEC_VERSION)`);
  });
}
