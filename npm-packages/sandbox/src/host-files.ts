// The files of the uses' `file` and `url` params, got in the host's page for both page modes (spec §7.4, §15;
// docs/files-in-the-sandbox.md, decisions 4, 7 and 8): as images are, in their order, with the reader asked about a
// remote origin; a file read capped and checked against its param's `accept`, a file not read known by its details only.

import type { FileAnswer, FileParam } from "@compmd/render";
import { cappedBody, FILE_CAP } from "./capped-body.ts";
import { DocumentFolder } from "./document-folder.ts";
import { lengthOf } from "./file-length.ts";
import { accepts, fileNameOf, fileTypeOf } from "./file-types.ts";
import { ImageGate } from "./image-gate.ts";
import { heldFile, isOwn, type OwnImages, type PackFiles } from "./images.ts";
import { fileKeyOf, fileParamOfKey } from "./protocol/messages.ts";
import { remoteOrigin } from "./remote-origin.ts";
import { urlIn } from "./url-in.ts";

/** How a remote file is asked for: never with the reader's credentials, never telling the server which page asked. */
const PRIVATE: RequestInit = { credentials: "omit", referrerPolicy: "no-referrer" };

/**
 * The host's page's source of the uses' files: `@compmd/render`'s `files` in host mode, and what answers a page frame's
 * asks in frame mode.
 *
 * @example
 * const files = new HostFiles(fetch, document.baseURI, { schemes: ["app"], file: attachment }, gate, packs, folder);
 * createPage(container, { files: (param) => files.answer(param) });
 */
export class HostFiles {
  readonly #fetch: typeof fetch;
  readonly #base: string;
  readonly #own: OwnImages;
  readonly #gate: ImageGate;
  readonly #packs: PackFiles | undefined;
  readonly #folder: DocumentFolder;
  readonly #cap: number;
  /** The answers given, by what was asked: a file asked for again, by another use or a frame, is fetched once. */
  readonly #answers = new Map<string, Promise<FileAnswer>>();
  readonly #listeners = new Set<(urls: ReadonlySet<string>) => void>();

  /**
   * Fetches with `fetcher`, a relative address against `base`, once `gate` lets it; one of the host's own schemes comes
   * from `own.file`, a registry pack's file from `packs.files`, a file of the document's folder from `folder`. A file
   * read is at most `cap` bytes.
   */
  constructor(fetcher: typeof fetch, base: string, own: OwnImages = { schemes: [] }, gate: ImageGate = new ImageGate({ base }), packs?: PackFiles, folder: DocumentFolder = new DocumentFolder(), cap: number = FILE_CAP) {
    // Called on its own: the page's `fetch` throws when called on another object.
    this.#fetch = (input, init) => fetcher(input, init);
    this.#base = base;
    this.#own = own;
    this.#gate = gate;
    this.#packs = packs;
    this.#folder = folder;
    this.#cap = cap;
  }

  /**
   * What a use gets for `param`: a file param's `File`, or its details when it isn't read; a page's address; `{ refused:
   * origin }` until the reader allows a remote origin (asked the first time); or `{ unavailable }`, with why. A refused
   * or unavailable answer is asked for anew the next time. A `framed` use, a strict or permissive one, gets a page's
   * address with no question: nothing loads from it before the reader's click in its box (spec §15).
   */
  answer(param: FileParam, framed = false): Promise<FileAnswer> {
    if (framed && param.destination === "url") return Promise.resolve(this.#pageAddress(param));
    const key = fileKeyOf(param);
    const known = this.#answers.get(key);
    if (known) return known;
    const answer = (param.destination === "url" ? this.#page(param) : this.#file(param)).catch((): FileAnswer => ({ unavailable: "missing" }));
    this.#answers.set(key, answer);
    void answer.then((given) => {
      if (typeof given === "object" && ("refused" in given || "unavailable" in given)) this.#answers.delete(key);
    });
    return answer;
  }

  /** The address `param` names, as the host's page loads or opens it: a pack's file under `packs.at`, a relative one resolved. */
  address(param: FileParam): string {
    if (param.pack) return `${this.#packs?.at ?? ""}${param.url}`;
    return this.#folder.address(param.url, param.destination === "url" ? "link" : "file");
  }

  /** The URL `param`'s file loads from, `address` read against the base; `undefined` for one of the host's own schemes. */
  urlOf(param: FileParam): string | undefined {
    return isOwn(param.url, this.#own.schemes) ? undefined : urlIn(this.address(param), this.#base);
  }

  /**
   * The files at `urls` changed (`View.filesChanged`): the answers kept for them go, so the next ask gets each file as
   * it is now, and the pages and frames listening (`onChanged`) ask again for what they show of them.
   */
  changed(urls: ReadonlySet<string>): void {
    for (const key of [...this.#answers.keys()]) if (this.isAt(fileParamOfKey(key), urls)) this.#answers.delete(key);
    for (const listener of [...this.#listeners]) listener(urls);
  }

  /** Whether `param`'s file loads from one of `urls`. */
  isAt(param: FileParam, urls: ReadonlySet<string>): boolean {
    const url = this.urlOf(param);
    return url !== undefined && urls.has(url);
  }

  /** Calls `listener` with the URLs of each change of files (`changed`); the function it returns stops it. */
  onChanged(listener: (urls: ReadonlySet<string>) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** The origin the reader is asked about for `param`, as for an image's; `undefined` for none, such as the page's own. */
  originOf(param: FileParam): string | undefined {
    return isOwn(param.url, this.#own.schemes) ? undefined : remoteOrigin(this.address(param), this.#base);
  }

  /**
   * The file param's file to offer the reader, from where it is, never a component's copy (spec §7.4): a fresh `File`
   * of one the host gives or the host's page's origin serves, uncapped, or the address of a remote one, which opens as
   * a link does. `undefined` when it can't be had.
   */
  async offered(param: FileParam): Promise<File | string | undefined> {
    const address = this.address(param);
    const name = fileNameOf(param.url);
    try {
      const local = await this.#local(param, address);
      if (local) return asFile(local, name, fileTypeOf(local.type, name));
      if (isOwn(param.url, this.#own.schemes)) return undefined;
      const url = new URL(address, this.#base);
      if (url.origin !== new URL(this.#base).origin) return url.href;
      const response = await this.#fetch(url, PRIVATE);
      return response.ok ? asFile(await response.blob(), name, fileTypeOf(response.headers.get("content-type"), name)) : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * The file param's file to show the reader in the browser's own viewer (spec §7.4, `"view"`), from where it is: the
   * address of one the host's page's origin serves, or of a remote one, as a link to it opens; a fresh `File` of one the
   * host gives. `undefined` when it can't be had.
   */
  async viewed(param: FileParam): Promise<File | URL | undefined> {
    const address = this.address(param);
    const name = fileNameOf(param.url);
    try {
      const local = await this.#local(param, address);
      if (local) return asFile(local, name, fileTypeOf(local.type, name));
      return isOwn(param.url, this.#own.schemes) ? undefined : new URL(address, this.#base);
    } catch {
      return undefined;
    }
  }

  async #page(param: FileParam): Promise<FileAnswer> {
    const address = this.#pageAddress(param);
    if (isOwn(param.url, this.#own.schemes)) return address;
    const decision = await this.#gate.decide(address);
    return "refused" in decision ? decision : address;
  }

  /** A page's address: as written for one of the host's own schemes, else resolved against the base. */
  #pageAddress(param: FileParam): string {
    const address = this.address(param);
    return isOwn(param.url, this.#own.schemes) ? address : new URL(address, this.#base).href;
  }

  async #file(param: FileParam): Promise<FileAnswer> {
    const address = this.address(param);
    const name = fileNameOf(param.url);
    const local = await this.#local(param, address);
    if (local) return this.#given(param, local, name);
    if (isOwn(param.url, this.#own.schemes)) return { unavailable: "missing" };
    const url = new URL(address, this.#base);
    const decision = await this.#gate.decide(url.href);
    if ("refused" in decision) return decision;
    const response = await this.#fetch(url, { ...PRIVATE, method: param.read ? "GET" : "HEAD" });
    if (!response.ok) return { unavailable: "missing" };
    const type = fileTypeOf(response.headers.get("content-type"), name);
    if (!accepts(param.accept, type, name)) {
      await response.body?.cancel();
      return { unavailable: "type" };
    }
    if (!param.read) return { name, type, size: lengthOf(response), modified: isoOf(response.headers.get("last-modified")) };
    const body = await cappedBody(response, this.#cap, type);
    return body === "too-large" ? { unavailable: "too-large" } : asFile(body, name, type);
  }

  /** A file the host gives or holds, checked as a fetched one is: by its type, and, when read, by its size. */
  #given(param: FileParam, file: Blob, name: string): FileAnswer {
    const type = fileTypeOf(file.type, name);
    if (!accepts(param.accept, type, name)) return { unavailable: "type" };
    if (!param.read) return { name, type, size: file.size, modified: file instanceof File ? new Date(file.lastModified).toISOString() : null };
    return file.size > this.#cap ? { unavailable: "too-large" } : asFile(file, name, type);
  }

  /** The file the host gives or holds for `param`: of its own scheme, a registry pack's, or one of the document's folder. */
  async #local(param: FileParam, address: string): Promise<Blob | undefined> {
    if (isOwn(param.url, this.#own.schemes)) return this.#own.file?.(param.url);
    if (param.pack) return heldFile(address, this.#packs);
    return this.#folder.file(address, "file");
  }
}

/** `blob` as a `File` named `name` of `type`, keeping the time a `File` was modified. */
const asFile = (blob: Blob, name: string, type: string): File => new File([blob], name, { type, ...(blob instanceof File ? { lastModified: blob.lastModified } : {}) });

/** An HTTP date as an ISO timestamp, or `null` without one or when it isn't a date. */
function isoOf(date: string | null): string | null {
  if (date === null) return null;
  const time = Date.parse(date);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}
