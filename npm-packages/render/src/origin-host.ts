/**
 * The host of `origin`, as a reader knows a site, for a refused image's or file's button; the origin itself when it
 * isn't a URL.
 *
 * @example
 * hostOf("https://photos.example.com"); // "photos.example.com"
 */
export function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}
