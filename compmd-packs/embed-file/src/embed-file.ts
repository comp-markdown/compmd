// `embed-file`: a file the document links, shown as an attachment: what it is (the fallback's text), its name, kind
// and size, and a Download button. The file param is declared `read: false`, so the component gets the file's details
// and never its contents; the button asks the host to offer the file (`context.open`), which it saves from where it
// is, and only on the reader's click. A reader without the pack gets the fallback, a link to the file.
import { component, DrawingSheet } from "@compmd/pack/component";

/**
 * A file's details, as the host gives them for a file param declared `read: false` (spec §7.4): `size` is `null` when
 * the host can't tell it, as from a server that compresses the file.
 */
export interface FileDetails {
  name: string;
  type: string;
  size: number | null;
  modified: string | null;
}

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  src: FileDetails;
}

/** The classes of the card's parts. */
export const CLASSES = { card: "embed-file", name: "embed-file-name", details: "embed-file-details", download: "embed-file-download" } as const;

/** What kind of file `name`, of media type `type`, is, in a word a reader knows; its extension in capitals otherwise. */
export function kindOf(name: string, type: string): string {
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  const byExtension: Record<string, string> = {
    pdf: "PDF",
    csv: "Spreadsheet",
    xls: "Spreadsheet",
    xlsx: "Spreadsheet",
    ods: "Spreadsheet",
    doc: "Document",
    docx: "Document",
    odt: "Document",
    rtf: "Document",
    ppt: "Presentation",
    pptx: "Presentation",
    odp: "Presentation",
    zip: "Archive",
    gz: "Archive",
    tar: "Archive",
    "7z": "Archive",
    txt: "Text",
    md: "Text",
    epub: "E-book",
  };
  const known = byExtension[extension];
  if (known !== undefined) return known;
  const family = type.split("/")[0];
  const byFamily: Record<string, string> = { image: "Image", audio: "Audio", video: "Video", text: "Text" };
  if (family !== undefined && byFamily[family] !== undefined) return byFamily[family];
  return extension === "" ? "File" : extension.toUpperCase();
}

const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/**
 * `bytes` written for a reader in `lang`, in the largest unit it is at least one of, at most one decimal: decimal
 * units, as most systems show sizes.
 *
 * @example
 * sizeText(2_400_000, "en"); // "2.4 MB"
 */
export function sizeText(bytes: number, lang: string): string {
  let size = Math.max(0, bytes);
  let unit = 0;
  while (size >= 1000 && unit < UNITS.length - 1) {
    size /= 1000;
    unit += 1;
  }
  // Bytes written out ("300 bytes"), the larger units short ("2.4 MB").
  return new Intl.NumberFormat(lang, { style: "unit", unit: UNITS[unit], unitDisplay: unit === 0 ? "long" : "short", maximumFractionDigits: unit === 0 ? 0 : 1 }).format(size);
}

/** The details line: the file's name, its kind and its size, in `lang`; no size when the host can't tell it. */
export function detailsOf(file: FileDetails, lang: string): string {
  return [file.name, kindOf(file.name, file.type), ...(file.size === null ? [] : [sizeText(file.size, lang)])].join(" · ");
}

/** The card's look, through the CSSOM, which a strict frame's policy allows. */
const CARD = "display: flex; align-items: center; gap: 0.75em; padding: 0.6em 0.8em; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.5em;";
const BUTTON = "margin-inline-start: auto; font: inherit; font-size: 0.9em; padding: 0.3em 0.9em; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer;";

/** The pack's stylesheet: on paper there is nothing to click, so the card says what the file is, without its button. */
const CSS = `@media print { .${CLASSES.download} { display: none !important; } }`;

const SVG = "http://www.w3.org/2000/svg";

/**
 * A page with its corner folded, in the text colour: drawn, not an emoji, which a page without an emoji font shows as
 * a blank.
 */
function fileIcon(document: Document): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "width: 1.75em; height: 1.75em; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round;";
  const page = svg.appendChild(document.createElementNS(SVG, "path"));
  page.setAttribute("d", "M6 2.75h8l4.25 4.25v14.25H6z");
  const corner = svg.appendChild(document.createElementNS(SVG, "path"));
  corner.setAttribute("d", "M14 2.75V7h4.25");
  return svg;
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default component<Params>((target, context) => {
  const document = target.ownerDocument;
  const card = document.createElement("div");
  card.className = CLASSES.card;
  card.style.cssText = CARD;
  card.append(fileIcon(document));
  const text = card.appendChild(document.createElement("div"));
  text.style.cssText = "min-width: 0;";
  const title = text.appendChild(document.createElement("div"));
  title.className = CLASSES.name;
  title.style.cssText = "font-weight: 600; overflow-wrap: anywhere;";
  const details = text.appendChild(document.createElement("div"));
  details.className = CLASSES.details;
  details.style.cssText = "font-size: 0.85em; opacity: 0.75; overflow-wrap: anywhere;";
  const button = card.appendChild(document.createElement("button"));
  button.type = "button";
  button.className = CLASSES.download;
  button.textContent = "Download";
  button.style.cssText = BUTTON;
  button.addEventListener("click", () => {
    context.open("src", "save");
  });
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }

  const show = ({ src }: Params) => {
    title.textContent = context.fallback.text || src.name;
    details.textContent = detailsOf(src, context.lang);
    button.setAttribute("aria-label", `Download ${src.name}`);
  };
  show(context.params);
  target.replaceChildren(card);
  return {
    update: (params) => {
      show(params);
      if (card.parentNode !== target) target.replaceChildren(card);
    },
  };
});
