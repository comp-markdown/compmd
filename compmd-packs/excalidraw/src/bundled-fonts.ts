// Excalidraw's Latin fonts, bundled in the module and given to the browser from their bytes, so a strict frame
// (`font-src 'self' blob:`) draws with them and fetches nothing (docs/excalidraw-pack.md, decision on fonts; their
// licences are in FONTS.md). Excalidraw makes a `FontFace` for each font file from a web address
// (`EXCALIDRAW_ASSET_PATH`, then esm.sh), and only a web address: so the frame's `FontFace` is replaced, before
// Excalidraw loads, by one that takes a bundled file's bytes instead, and a file not bundled from the reader's own fonts
// (`local()`), which fetches nothing either. Not bundled: the CJK font, 13 MB; Liberation Sans, whose licence its file
// doesn't show, and which Excalidraw keeps for drawing on a server, out of its font picker. Any other font face (a document's own fonts, from the sandbox) is made as it asks. Each use has a
// frame of its own, so the replacement is this pack's alone.

/** The bundled font files, by file name: a `data:` URL each, which is only ever decoded, never loaded as a URL. */
const FILES: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(["../node_modules/@excalidraw/excalidraw/dist/prod/fonts/*/*.woff2", "!**/Xiaolai/**", "!**/Liberation/**"], {
      query: "?inline",
      import: "default",
      eager: true,
    }),
  ).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

/** The interface's font, which Excalidraw's stylesheet names by `@font-face` rules: its files and weights. */
const INTERFACE_FONT = [
  ["Assistant-Regular.woff2", "400"],
  ["Assistant-Medium.woff2", "500"],
  ["Assistant-SemiBold.woff2", "600"],
  ["Assistant-Bold.woff2", "700"],
] as const;

const FONT_FILE = /fonts\/[^/]+\/([^/)"']+\.woff2)/;

function bytesOf(dataUrl: string): ArrayBuffer {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

/** What a font face Excalidraw makes from `source` is made from instead: the bundled file's bytes, or the reader's own font. */
export function bundledSource(family: string, source: string): string | ArrayBuffer {
  const file = FONT_FILE.exec(source)?.[1];
  if (file === undefined) return source;
  const url = FILES[file];
  return url === undefined ? `local("${family}")` : bytesOf(url);
}

/** Excalidraw's stylesheet without its `@font-face` rules for the interface's font, which `addInterfaceFont` adds. */
export function withoutInterfaceFont(css: string): string {
  return css.replace(/@font-face\{font-family:Assistant;[^}]*\}/g, "");
}

/** Adds the interface's font to `fonts` from its bundled bytes. */
export function addInterfaceFont(fonts: FontFaceSet, Face: typeof FontFace): void {
  for (const [file, weight] of INTERFACE_FONT) {
    const url = FILES[file];
    if (url !== undefined) fonts.add(new Face("Assistant", bytesOf(url), { weight, display: "swap" }));
  }
}

const Native = globalThis.FontFace;
globalThis.FontFace = class BundledFontFace extends Native {
  constructor(family: string, source: string | BufferSource, descriptors?: FontFaceDescriptors) {
    super(family, typeof source === "string" ? bundledSource(family, source) : source, descriptors);
  }
};
