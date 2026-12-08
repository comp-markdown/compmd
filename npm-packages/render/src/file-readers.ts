// What a page shows from files that may change while it is open: its images and its uses' files. A host that learns a
// file changed (an editor's preview, docs/component-files.md, decision 14) tells the page, and each view that read it
// reads it again, keeping what it shows until the new file is there.

import type { FileParam } from "./file-params.ts";

/**
 * The files that changed, as the host knows them: by a use's file param, and by an image's `src` as the page's image
 * source is given it.
 */
export interface FileChanges {
  file(param: FileParam): boolean;
  image(src: string): boolean;
}

/** A view showing something read from files: an image, or a use with file params. */
export interface FileReader {
  /** Whether it read a file of `changes`. */
  reads(changes: FileChanges): boolean;
  /** Reads its files again, showing what it shows until they are there. */
  reread(): void;
}

/**
 * The page's views that read files, while they show what they read.
 *
 * @example
 * readers.add(view);
 * readers.changed({ file: () => false, image: (src) => src === "map.png" }); // the map reads its file again
 */
export class FileReaders {
  readonly #readers = new Set<FileReader>();

  add(reader: FileReader): void {
    this.#readers.add(reader);
  }

  /** `reader` shows something else now, or is gone. */
  remove(reader: FileReader): void {
    this.#readers.delete(reader);
  }

  /** Files changed: each view that read one reads it again. */
  changed(changes: FileChanges): void {
    for (const reader of [...this.#readers]) if (reader.reads(changes)) reader.reread();
  }
}
