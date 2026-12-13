// The conformance page's document: `conformance/traceability.comp.md` and the CSVs beside it, as `cargo make
// traceability` writes them, read when the site is built, never a copy kept by hand. Its relative links go where they
// work from the site: the spec to the site's spec page, the rest (the set's README, its cases) to the repository.

/** The document's file, by its name in the conformance folder, as its links and data name it. */
export const DOCUMENT = "traceability.comp.md";

/** Where the document is in the repository, which its relative links resolve against. */
const IN_REPOSITORY = `https://github.com/comp-markdown/compmd/blob/main/conformance/${DOCUMENT}`;

/** The spec's file in the repository, whose page is the site's `spec/`. */
const SPEC = new URL("../spec/compmd-spec-v1.md", IN_REPOSITORY).pathname;

/**
 * The document's files by their name in the conformance folder, from Vite's glob of them (keyed by their path from the
 * module that globbed them).
 *
 * @example
 * traceabilityFiles({ "../../../conformance/traceability.csv": "section,area,cases" }); // { "traceability.csv": "section,area,cases" }
 */
export const traceabilityFiles = (globbed: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(globbed).map(([path, text]) => [path.slice(path.lastIndexOf("/") + 1), text]));

/**
 * The address a relative destination of the document stands for, from the page at `page`: the spec's file is the site's
 * spec page, at the same section; any other file or folder is the repository's.
 *
 * @example
 * traceabilityLink("../spec/compmd-spec-v1.md#132-conformance-tests", "https://compmd.dev/conformance/"); // "https://compmd.dev/spec/#132-conformance-tests"
 * traceabilityLink("base-syntax/emphasis", "https://compmd.dev/conformance/"); // "https://github.com/comp-markdown/compmd/blob/main/conformance/base-syntax/emphasis"
 */
export function traceabilityLink(destination: string, page: string): string {
  const url = new URL(destination, IN_REPOSITORY);
  return url.pathname === SPEC ? new URL(`../spec/${url.hash}`, page).href : url.href;
}
