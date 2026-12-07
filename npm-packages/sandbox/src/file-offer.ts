// Offering the reader a use's file (spec §7.4, `open`; docs/files-in-the-sandbox.md, decision 9): in the host's page,
// only while its window has a reader's click, which a click in a frame gives its ancestors and a frame's code can't
// make up; from where the file is, never from a component's copy.

import type { FileParam } from "@compmd/render";
import { fileNameOf } from "./file-types.ts";
import type { HostFiles } from "./host-files.ts";

/**
 * A host's own way to offer a file: by the address it names and its name, as the host's page saves or shows it. A host
 * that wants a remote file saved, rather than opened as a link, gives it.
 */
export type OpenFile = (url: string, name: string) => void;

/** Whether `window` has a reader's click now (its transient user activation); `false` where the browser can't say. */
export function hasReaderClick(window: Window): boolean {
  return (window.navigator as { userActivation?: { isActive: boolean } }).userActivation?.isActive === true;
}

/**
 * Offers the reader `param`'s file, when `window` has a reader's click: by `open` when the host gives it; else a file
 * the host gives or its page's origin serves as a download of a fresh copy, with its name; a remote one by `link`, as
 * the host's page opens a link, its URL shown to the reader first (spec §15 rule 4). Nothing without a click.
 *
 * @example
 * child.on("open", (param) => void offerFile(window, files, param, options.openFile, (url) => emit("link", { url })));
 */
export async function offerFile(window: Window, files: HostFiles, param: FileParam, open: OpenFile | undefined, link: (url: string) => void): Promise<void> {
  // Read now: a click's activation lasts a moment, and a later one may not be this.
  if (!hasReaderClick(window)) return;
  if (open) {
    open(files.address(param), fileNameOf(param.url));
    return;
  }
  const offered = await files.offered(param);
  if (typeof offered === "string") link(offered);
  else if (offered) download(window.document, offered);
}

/** Saves `file` as the browser downloads one, under its name. */
function download(document: Document, file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  // After the browser has started the download, which it does once the click's task has run.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
