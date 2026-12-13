// The spec's companion, *CompMD packs on a registry*, as a section of the spec's page: where it is, and where the links
// between the two go, within the page, since a reader of one is a click from the other.

import { renderMarkdown, type RenderedSpec } from "./spec.ts";

/** The spec's file, and its companion's, by name: they link to each other by it. */
export const SPEC = "compmd-spec-v1.md";
export const COMPANION = "compmd-registry-v1.md";

/** The folder of the repository both are in. */
export const SPEC_FOLDER = "spec/";

/** The id of the companion's section on the spec's page; its own ids are under it (`registry-4-who-fetches`). */
export const COMPANION_SECTION = "registry";

/**
 * Where a link written in the spec or its companion goes on the page that holds both: a link to the other, or to a
 * section of it, within the page; `undefined` for any other link, which stays as it is.
 *
 * @example
 * betweenThem("compmd-registry-v1.md#4-who-fetches"); // "#registry-4-who-fetches"
 * betweenThem("compmd-spec-v1.md#64-packages-and-the-registry"); // "#64-packages-and-the-registry"
 */
export function betweenThem(href: string): string | undefined {
  const [file = "", fragment] = href.split("#");
  const path = file.replace(/^\.\//, "");
  if (path === COMPANION) return fragment ? `#${COMPANION_SECTION}-${fragment}` : `#${COMPANION_SECTION}`;
  if (path === SPEC) return `#${fragment ?? ""}`;
  return undefined;
}

/** The site's page of each file the spec links to that has one, by the link as the spec writes it, from the site's root. */
const SITE_PAGES: Readonly<Record<string, string>> = { "../conformance/traceability.comp.md": "conformance/" };

/**
 * Where a link written in the spec or its companion goes on a spec page whose path to the site's root is `root`: within
 * the page (`betweenThem`), or to the site's own page of the file; `undefined` for any other link.
 *
 * @example
 * siteLink("../../")("../conformance/traceability.comp.md"); // "../../conformance/"
 */
export const siteLink =
  (root: string) =>
  (href: string): string | undefined => {
    const page = SITE_PAGES[href];
    return betweenThem(href) ?? (page === undefined ? undefined : `${root}${page}`);
  };

/**
 * The draft a version of the spec is, from its header (`**Version 1.0-draft.13.`, spec §1); `undefined` for a release,
 * and for a version from before drafts were numbered.
 *
 * @example
 * draftOf("**Version 1.0-draft.13. Last changed 2026-11-17.**"); // "1.0-draft.13"
 */
export const draftOf = (spec: string): string | undefined => /^\*\*Version (\d+\.\d+-draft\.\d+)\./m.exec(spec)?.[1];

/** The spec's page, rendered, and the draft it is (`draftOf`). */
export interface SpecPage extends RenderedSpec {
  draft: string | undefined;
}

/**
 * The spec's page: the spec, then its companion as a section of it, each from `read` (a file of the repository by its
 * path, at one version: `undefined` when that version has none), with their contents together. `blob` is the
 * repository's file URL at that version, ending in `/`, which each heading's source link starts with; `root` the path
 * from the page to the site's root (`siteLink`).
 */
export async function renderSpecPage(read: (path: string) => string | undefined, blob: string, root = "../"): Promise<SpecPage> {
  const link = siteLink(root);
  const text = read(`${SPEC_FOLDER}${SPEC}`) ?? "";
  const spec = await renderMarkdown(text, { blob, path: `${SPEC_FOLDER}${SPEC}` }, { rules: true, link });
  const draft = draftOf(text);
  const written = read(`${SPEC_FOLDER}${COMPANION}`);
  if (written === undefined) return { ...spec, draft };
  const companion = await renderMarkdown(written, { blob, path: `${SPEC_FOLDER}${COMPANION}` }, { rules: true, link, section: COMPANION_SECTION });
  return {
    html: `${spec.html}<section class="companion" aria-labelledby="${COMPANION_SECTION}">${companion.html}</section>`,
    toc: [...spec.toc, ...companion.toc],
    draft,
  };
}
