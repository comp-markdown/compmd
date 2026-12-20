// What the tools open: a document as a processor's request, with the files it reads, which the tools show beside its
// text: the document's own files to edit, the others read-only.

import type { Request } from "@compmd/processor";
import type { DocumentFileSource } from "@compmd/sandbox";

/** A document the tools open. */
export interface DevtoolsDocument {
  /** The document as a processor's request: its path, its files (its own text among them), packs, data, inputs. */
  request: Request;
  /** What it reads besides itself, shown beside its text: its files, its packs' files, its remote and host data. */
  files?: readonly SupportingFile[];
  /**
   * The files the page's host gives itself (`@compmd/sandbox`'s `files`): a use's file param, or a relative image,
   * reads one by the address its destination resolves to, where the page's own address has none, as a listed pack's
   * demo's files. Without it, those load from beside the page.
   */
  hostFiles?: DocumentFileSource;
}

/** A file a document reads, by the name it is shown under. */
export interface SupportingFile {
  name: string;
  text: string;
  /**
   * Its path in the request's `files`, for one of the document's own files (a data file, a document it imports): the
   * reader edits it as the document's text, and the page follows. Without one, the file is shown read-only.
   */
  path?: string;
}
