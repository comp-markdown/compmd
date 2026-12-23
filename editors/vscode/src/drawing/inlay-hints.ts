// Whether VS Code shows inlay hints, which each request for a plan says (`inlayHints`; [a document drawn in the
// editor], decision 7): the server counts the values they show in a table's cells.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

/** The setting that shows them, which a language may have its own value of. */
export const INLAY_HINTS_SETTING = "editor.inlayHints.enabled";

/** Whether hints are shown while no key is held, by the setting's value. */
export function showsInlayHints(enabled: string | undefined): boolean {
  return enabled === "on" || enabled === "onUnlessPressed";
}
