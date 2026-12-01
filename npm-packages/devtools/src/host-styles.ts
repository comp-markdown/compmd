// The host styles: stylesheets a host might give a document's page, which the preview lets the writer try, and the
// playground the author. Each is a file of the package's `host-styles/` folder, `<id>.css`, which a host serves and
// gives the page: a frame links it, and a page in host mode, in the tools' shadow root, too.

/** The host styles, the first the one a page shows in when none is chosen. */
export const HOST_STYLES = [
  { id: "reference", label: "Reference" },
  { id: "github", label: "GitHub-like" },
  { id: "docs", label: "Documentation" },
  { id: "fancy", label: "Fancy" },
  { id: "terminal", label: "Terminal" },
  { id: "magazine", label: "Magazine" },
  { id: "sketch", label: "Hand-drawn" },
  { id: "unstyled", label: "Unstyled" },
] as const;

/** A host style's id. */
export type HostStyle = (typeof HOST_STYLES)[number]["id"];

/** The host style `id` names; `undefined` when none does. */
export const hostStyleOf = (id: string | undefined): HostStyle | undefined => HOST_STYLES.find((style) => style.id === id)?.id;

/**
 * The URL of `style`'s stylesheet in `folder`, the URL a host serves the package's `host-styles/` folder at.
 *
 * @example
 * hostStyleUrl("https://example.org/host-styles/", "github"); // "https://example.org/host-styles/github.css"
 */
export const hostStyleUrl = (folder: string, style: HostStyle): string => new URL(`${style}.css`, folder).href;
