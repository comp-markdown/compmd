// A view's document's relative links, images and fonts' files, as its host resolves them (`@compmd/render`'s
// `resolve`): against the document's own base, a review's revision or the host's own route, rather than the page's
// URL. The host may also give a relative image's or font's file itself, by the address it resolved to, where the page
// can't load that address: an app with no server, a document at a past revision. Both page modes go through it: the
// host's page renders with its resolver, and a page frame's links and its asks for files, which name a destination as
// the document has it, are resolved in the host's page, so the frame never sees the addresses.

import { resolveDestination, type DestinationKind, type DestinationResolver } from "@compmd/render";

/** What a file is for: an image's, or a font's. */
export type FileKind = Exclude<DestinationKind, "link">;

/**
 * The file of the document's relative image or font, by the address its destination resolved to (the destination as
 * written without a resolver); `undefined` when the host has none, and the page loads the address.
 */
export type DocumentFileSource = (url: string, kind: FileKind) => Promise<Blob | undefined>;

/** A view's resolver and its source of files, both optional. */
export interface DocumentFolderOptions {
  /** The address each relative destination of the document stands for, as `@compmd/render`'s `resolve`. */
  resolve?: DestinationResolver | undefined;
  /** The file of a relative image or font the host gives itself, by its address. */
  files?: DocumentFileSource | undefined;
  /**
   * The address a wiki link's target (`Page#Heading`, spec §2.3) stands for, as `@compmd/render`'s `wikiLink`: in host
   * mode only. Without it, or an answer, a wiki link shows its label as text, as it always does in a page's frame.
   *
   * @example
   * wikiLink: (target) => `/wiki?to=${encodeURIComponent(target)}`
   */
  wikiLink?: ((target: string) => string | undefined) | undefined;
}

/**
 * A view's document's relative destinations: the addresses they resolve to, and the files the host gives of them.
 *
 * @example
 * const folder = new DocumentFolder({ resolve: (to) => `/files/docs/${to}`, files: (url) => stored.get(url) });
 * folder.address("img/map.png", "image"); // "/files/docs/img/map.png"
 * await folder.file("/files/docs/img/map.png", "image"); // the Blob `files` gave, or undefined
 */
export class DocumentFolder {
  readonly #resolve: DestinationResolver | undefined;
  readonly #files: DocumentFileSource | undefined;
  /** Where the host serves the packs' files: a pack's own image or link is under it, never the document's own. */
  readonly #packs: string | undefined;
  /** The addresses images and fonts' files resolved to, with what each is for: `files` is asked for these alone. */
  readonly #addresses = new Map<string, FileKind>();

  /** The address a wiki link's target stands for, when the host gives one. */
  readonly wikiLink: DocumentFolderOptions["wikiLink"];

  constructor({ resolve, files, wikiLink }: DocumentFolderOptions = {}, packs?: string) {
    this.wikiLink = wikiLink;
    this.#resolve = resolve;
    this.#files = files;
    this.#packs = packs;
  }

  /**
   * The resolver a page renders with (`@compmd/render`'s `resolve`), which keeps the addresses it gives for `file`;
   * `undefined` when the host gave neither a resolver nor files, and destinations stay as written.
   */
  get resolver(): DestinationResolver | undefined {
    if (this.#resolve === undefined && this.#files === undefined) return undefined;
    return (destination, kind) => this.#resolved(destination, kind);
  }

  /**
   * `destination`, as the document has it, as the page loads or opens it: a relative one resolved, except under the
   * packs' files (a pack's own, which its page resolved already); any other as written.
   */
  address(destination: string, kind: DestinationKind): string {
    if (this.#packs !== undefined && destination.startsWith(this.#packs)) return destination;
    return resolveDestination(destination, kind, this.resolver);
  }

  /**
   * The file the host gives of the image or font at `url`, an address a relative destination resolved to;
   * `undefined` for any other address, when it gives none, or when it fails.
   */
  async file(url: string, kind: FileKind): Promise<Blob | undefined> {
    if (this.#files === undefined || this.#addresses.get(url) !== kind) return undefined;
    try {
      return await this.#files(url, kind);
    } catch {
      return undefined;
    }
  }

  #resolved(destination: string, kind: DestinationKind): string {
    const url = this.#resolve === undefined ? destination : this.#resolve(destination, kind);
    if (kind !== "link" && this.#files !== undefined) this.#addresses.set(url, kind);
    return url;
  }
}
