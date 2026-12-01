// The spec's companions, *CompMD packs on a registry* and *The CompMD pack index*, as sections of the spec's page:
// where each is, and where the links between them go, within the page, since a reader of one is a click from the
// others.

import { renderMarkdown, type RenderedSpec } from "./spec.ts";

/** The spec's file, by name: the companions link to it by it. */
export const SPEC = "compmd-spec-v1.md";

/**
 * Each companion: its file, by name, which the spec and the others link to it by, and the id of its section on the
 * spec's page, its own ids under it (`registry-4-who-fetches`). In the order the page shows them.
 */
export const COMPANIONS = [
  { file: "compmd-registry-v1.md", section: "registry" },
  { file: "compmd-index-v1.md", section: "index" },
] as const;

/** The folder of the repository they are all in. */
export const SPEC_FOLDER = "spec/";

/**
 * Where a link written in the spec or a companion goes on the page that holds them all: a link to one of them, or to
 * a section of it, within the page; `undefined` for any other link, which stays as it is.
 *
 * @example
 * betweenThem("compmd-registry-v1.md#4-who-fetches"); // "#registry-4-who-fetches"
 * betweenThem("compmd-index-v1.md"); // "#index"
 * betweenThem("compmd-spec-v1.md#64-packages-and-the-registry"); // "#64-packages-and-the-registry"
 */
export function betweenThem(href: string): string | undefined {
  const [file = "", fragment] = href.split("#");
  const path = file.replace(/^\.\//, "");
  const companion = COMPANIONS.find((candidate) => candidate.file === path);
  if (companion) return fragment ? `#${companion.section}-${fragment}` : `#${companion.section}`;
  if (path === SPEC) return `#${fragment ?? ""}`;
  return undefined;
}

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
 * The spec's page: the spec, then each companion it has at that version as a section of it, each from `read` (a file
 * of the repository by its path, at one version: `undefined` when that version has none), with their contents
 * together. `blob` is the repository's file URL at that version, ending in `/`, which each heading's source link starts
 * with.
 */
export async function renderSpecPage(read: (path: string) => string | undefined, blob: string): Promise<SpecPage> {
  const text = read(`${SPEC_FOLDER}${SPEC}`) ?? "";
  const spec = await renderMarkdown(text, { blob, path: `${SPEC_FOLDER}${SPEC}` }, { rules: true, link: betweenThem });
  const sections = [spec];
  let html = spec.html;
  for (const { file, section } of COMPANIONS) {
    const written = read(`${SPEC_FOLDER}${file}`);
    if (written === undefined) continue;
    const companion = await renderMarkdown(written, { blob, path: `${SPEC_FOLDER}${file}` }, { rules: true, link: betweenThem, section });
    html += `<section class="companion" aria-labelledby="${section}">${companion.html}</section>`;
    sections.push(companion);
  }
  return { html, toc: sections.flatMap(({ toc }) => toc), draft: draftOf(text) };
}
