// Offering the reader a use's file (spec §7.4, `open`; docs/files-in-the-sandbox.md, decision 9): in the host's page,
// only while its window has a reader's click, which a click in a frame gives its ancestors and a frame's code can't
// make up; from where the file is, never from a component's copy.

import type { FileOffer, FileParam } from "@compmd/render";
import { fileNameOf } from "./file-types.ts";
import type { HostFiles } from "./host-files.ts";

/**
 * A host's own way to offer a file: by the address it names, its name, and how the reader asked for it (`"save"` or
 * `"view"`; `undefined` leaves it to the host), as the host's page saves or shows it. A host that wants a remote file
 * saved, rather than opened as a link, gives it.
 */
export type OpenFile = (url: string, name: string, how?: FileOffer) => void;

/** Whether `window` has a reader's click now (its transient user activation); `false` where the browser can't say. */
export function hasReaderClick(window: Window): boolean {
  return (window.navigator as { userActivation?: { isActive: boolean } }).userActivation?.isActive === true;
}

/**
 * Offers the reader `param`'s file, when `window` has a reader's click, as `how` asks: by `open` when the host gives
 * it. Else `"view"` opens it as a link to it would be: the document's own file in a new tab, which shows a PDF or an
 * image in the browser's viewer, and a remote one by `link`, as the host's page opens a link, its URL shown to the
 * reader first (spec §15 rule 4). `"save"`, or no `how`, downloads a fresh copy of a file the host gives or its page's
 * origin serves, with its name, and offers a remote one by `link`. Nothing without a click.
 *
 * @example
 * child.on("open", (param, how) => void offerFile(window, files, param, how, options.openFile, (url) => emit("link", { url })));
 */
export async function offerFile(window: Window, files: HostFiles, param: FileParam, how: FileOffer | undefined, open: OpenFile | undefined, link: (url: string) => void): Promise<void> {
  // Read now: a click's activation lasts a moment, and a later one may not be this.
  if (!hasReaderClick(window)) return;
  if (open) {
    open(files.address(param), fileNameOf(param.url), how);
    return;
  }
  if (how === "view") {
    view(window, await files.viewed(param), link);
    return;
  }
  const offered = await files.offered(param);
  if (typeof offered === "string") link(offered);
  else if (offered) download(window.document, offered);
}

/** Shows `viewed` as a link to it opens: a file of the page's origin, or one the host gives, in a new tab. */
function view(window: Window, viewed: File | URL | undefined, link: (url: string) => void): void {
  if (viewed === undefined) return;
  if (viewed instanceof URL && viewed.origin !== window.location.origin) {
    link(viewed.href);
    return;
  }
  const url = viewed instanceof URL ? viewed.href : URL.createObjectURL(viewed);
  window.open(url, "_blank", "noopener");
  if (!(viewed instanceof URL)) revokeLater(url);
}

/** Saves `file` as the browser downloads one, under its name. */
function download(document: Document, file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  revokeLater(url);
}

/** Revokes `url` once the browser has started with it, which it does once the click's task has run. */
function revokeLater(url: string): void {
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
