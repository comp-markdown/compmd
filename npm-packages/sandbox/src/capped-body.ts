// A read file's body, up to the cap (spec §7.4; docs/files-in-the-sandbox.md, decision 7): a `Content-Length` over it is
// refused without reading, and a body that passes it as it streams is dropped there, so a server that says nothing, or
// lies, can't make the host's page hold more.

/** The largest file read for a component by default, in bytes: 25 MB (spec §7.4). */
export const FILE_CAP = 25 * 1024 * 1024;

/**
 * `response`'s body as a `Blob` of `type`, or `"too-large"` when it is larger than `cap` bytes.
 *
 * @example
 * const body = await cappedBody(await fetch(url), FILE_CAP, "application/pdf");
 * if (body === "too-large") warn();
 */
export async function cappedBody(response: Response, cap: number, type: string): Promise<Blob | "too-large"> {
  const length = Number(response.headers.get("content-length") ?? Number.NaN);
  if (length > cap) {
    await response.body?.cancel();
    return "too-large";
  }
  if (!response.body) return new Blob([], { type });
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return "too-large";
    }
    chunks.push(value);
  }
  return new Blob(chunks as BlobPart[], { type });
}
