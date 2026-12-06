import { styleRootOf, type StyleRoot } from "@compmd/render";

/** The rules each root has adopted, so each is adopted once however many uses mount there. */
const adopted = new WeakMap<StyleRoot, Set<string>>();

/**
 * Gives the document or shadow root `node` is styled in `rules` (the basics', a sizer's), once: a constructed stylesheet, which a
 * sandbox's CSP allows, or a `<style>` element where constructed stylesheets aren't supported. Kept for the root's
 * life, so a use more or less never restyles the page.
 */
export function adoptRules(node: Node, rules: string): void {
  const root = styleRootOf(node);
  const known = adopted.get(root) ?? new Set<string>();
  adopted.set(root, known);
  if (known.has(rules)) return;
  known.add(rules);
  const document = "host" in root ? root.ownerDocument : root;
  const Sheet = document.defaultView?.CSSStyleSheet;
  if (Sheet && typeof Sheet.prototype.replaceSync === "function" && "adoptedStyleSheets" in root) {
    const sheet = new Sheet();
    sheet.replaceSync(rules);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return;
  }
  const parent = "host" in root ? root : root.head;
  parent.appendChild(document.createElement("style")).textContent = rules;
}
