// A file's length from the answer to its `HEAD` request (spec §7.4), for a file param the component doesn't read.
// `Content-Length` is the length of the body as sent: a compressed answer's is the compressed length, not the file's,
// and a browser always asks for compression, so a page can't ask for the file's own. A page sees an answer's encoding
// only from its own origin (`Content-Encoding` isn't a CORS-safelisted header), so another origin's length may be a
// compressed one: no length then, never a wrong one.

/**
 * The file's length in bytes from `response`, or `null` when it can't be told: no `Content-Length`, a compressed
 * answer, or an answer from another origin, whose encoding the page can't see.
 *
 * @example
 * lengthOf(new Response(null, { headers: { "content-length": "2048" } })); // 2048
 * lengthOf(new Response(null, { headers: { "content-length": "512", "content-encoding": "gzip" } })); // null
 */
export function lengthOf(response: Response): number | null {
  if (response.type === "cors" || response.type === "opaque") return null;
  const encoding = response.headers.get("content-encoding");
  if (encoding !== null && encoding.trim().toLowerCase() !== "identity") return null;
  const length = response.headers.get("content-length");
  if (length === null || !/^\d+$/.test(length.trim())) return null;
  const bytes = Number(length.trim());
  return Number.isSafeInteger(bytes) ? bytes : null;
}
