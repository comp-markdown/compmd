// A document's images, for a page that can't load them itself: a page in a frame without the network gets each image's
// file from its host, which fetches only the images of the trees it sent.
import { resolveDestination, type DestinationResolver } from "./destination.ts";
import { htmlImageSources, safeUrl } from "./html.ts";
import { textOf, walk, type ExpandedCode, type ExpandedNode } from "./tree.ts";

/**
 * Where a page's images come from: the URL to show for an image's `src`, as the document has it, or `undefined` when
 * it can't be had, or `{ refused: origin }` when the reader hasn't allowed its origin (spec §15). Its alt text shows
 * until then, and stays when it can't; a refused one has a way to allow its origin (`SurfaceOptions.allowOrigin`).
 * `fresh` is `true` when the host said the image's file changed (`Page.filesChanged`): what the source kept of it
 * won't do, and the URL it gives must load the file as it is now, not as the browser loaded that URL before.
 */
export type ImageSource = (src: string, fresh?: boolean) => Promise<string | undefined | RefusedImage>;

/** An image whose origin the reader hasn't allowed (spec §15). */
export interface RefusedImage {
  refused: string;
}

/**
 * The `src` of every image `nodes` can show, as the renderer asks an {@link ImageSource} for it: Markdown images, link
 * reference definitions (which images may name), and images in raw HTML, an example's included; with `schemes`, the host's own schemes, as
 * the renderer has them (`ownSchemes`); a pack's image (`pack`) by the URL `packFile` gives it, as the renderer has
 * it (spec §12.3), none without it; and any other relative one as `resolve` gives it (`SurfaceOptions.resolve`).
 *
 * @example
 * imageSources(tree.children); // ["./logo.png", "https://example.com/photo.png"]
 * imageSources(tree.children, ["app"]); // ["./logo.png", "app:file/7"]
 * imageSources(tree.children, [], (place) => `/packs/${place}`); // ["/packs/@acme/kit@1.4.2/icons/star.svg"]
 */
export function imageSources(
  nodes: readonly ExpandedNode[],
  schemes: readonly string[] = [],
  packFile?: (place: string) => string | undefined,
  resolve?: DestinationResolver,
): string[] {
  const sources: string[] = [];
  const add = (url: string | undefined) => {
    const src = url === undefined ? undefined : safeUrl(url, schemes);
    if (src !== undefined) sources.push(src);
  };
  walk(nodes, (node) => {
    if (node.type === "html") for (const src of htmlImageSources(textOf(node.value), schemes)) add(resolveDestination(src, "image", resolve));
    // An example's block renders its own document (spec §7.8), images and all.
    const example = node.type === "code" ? (node as ExpandedCode).document : undefined;
    if (example) sources.push(...imageSources(example.children, schemes, packFile, resolve));
    if (node.type !== "image" && node.type !== "definition") return;
    add(node.pack === true ? packFile?.(textOf(node.url)) : resolveDestination(textOf(node.url), "image", resolve));
  });
  return sources;
}
