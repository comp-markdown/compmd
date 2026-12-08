/**
 * The URL `address` loads from, read against `base`; `undefined` when it isn't one.
 *
 * @example
 * urlIn("./songs/tune.gp", "https://docs.example.com/notes/"); // "https://docs.example.com/notes/songs/tune.gp"
 */
export function urlIn(address: string, base: string): string | undefined {
  try {
    return new URL(address, base).href;
  } catch {
    return undefined;
  }
}
