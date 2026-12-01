// The pack index the editor's Packs tab lists (docs/pack-index.md, I13), as its host gives it.

/** A pack index for the editor's Packs tab, and how its host opens a pack's demo. */
export interface PackIndex {
  /** The index's root, ending in `/`: `https://index.compmd.dev/v1/` for CompMD's own (`PACK_INDEX` of `@compmd/registry`). */
  root: string;
  /** Opens the demo of the listed pack `name`, `@scope/name`: the playground goes to its `?pack=`. */
  openDemo: (name: string) => void;
}
