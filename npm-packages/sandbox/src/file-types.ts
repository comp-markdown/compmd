// A file's media type, and whether a file param takes it (spec §7.3, §7.4; docs/files-in-the-sandbox.md, decision 7): the
// type its server or host gives, else its name's extension's, matched against `accept` as HTML's file input matches.

/** The types of the extensions a document's files most often have; a server's `Content-Type` comes first. */
const BY_EXTENSION: Readonly<Record<string, string>> = {
  csv: "text/csv",
  gif: "image/gif",
  gp: "application/x-guitar-pro",
  gp3: "application/x-guitar-pro",
  gp4: "application/x-guitar-pro",
  gp5: "application/x-guitar-pro",
  gpx: "application/x-guitar-pro",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  json: "application/json",
  md: "text/markdown",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  musicxml: "application/vnd.recordare.musicxml+xml",
  pdf: "application/pdf",
  png: "image/png",
  svg: "image/svg+xml",
  txt: "text/plain",
  webp: "image/webp",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xml: "application/xml",
  zip: "application/zip",
};

/** `name`'s extension, in lower case and without its dot; empty when it has none. */
const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? "" : name.slice(dot + 1).toLowerCase();
};

/**
 * A file's media type: `given` (a server's `Content-Type` or a `Blob`'s `type`) without its parameters, else its
 * name's extension's, else empty.
 *
 * @example
 * fileTypeOf("text/csv; charset=utf-8", "tides.csv"); // "text/csv"
 * fileTypeOf("", "minutes.pdf"); // "application/pdf"
 */
export function fileTypeOf(given: string | null | undefined, name: string): string {
  const type = (given ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return type !== "" ? type : (BY_EXTENSION[extensionOf(name)] ?? "");
}

/**
 * Whether a file of `type` named `name` is one `accept` lists: a media type exactly or by `type/*`, or an extension
 * (`.pdf`) against the name; any file without `accept`.
 *
 * @example
 * accepts(["application/pdf", ".pdf"], "application/octet-stream", "minutes.pdf"); // true
 * accepts(["image/*"], "image/png", "map.png"); // true
 */
export function accepts(accept: readonly string[] | undefined, type: string, name: string): boolean {
  if (accept === undefined) return true;
  const extension = `.${extensionOf(name)}`;
  return accept.some((entry) => {
    const wanted = entry.trim().toLowerCase();
    if (wanted.startsWith(".")) return wanted === extension;
    if (wanted.endsWith("/*")) return type.startsWith(wanted.slice(0, -1));
    return wanted === type;
  });
}

/**
 * A file's name: the last segment of its address's path, percent-decoded; `file` when it has none.
 *
 * @example
 * fileNameOf("https://example.org/songs/Wonder%20wall.gp5?v=2"); // "Wonder wall.gp5"
 */
export function fileNameOf(address: string): string {
  const path = address.split(/[?#]/)[0] ?? "";
  const last = path.slice(path.lastIndexOf("/") + 1);
  try {
    return decodeURIComponent(last) || "file";
  } catch {
    return last || "file";
  }
}
