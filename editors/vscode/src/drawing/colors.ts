// Each style of the drawing as a theme colour the extension contributes ([a document drawn in the editor], decision
// 6): `compmd.heading.2` is the colour `compmd.heading2`, which a theme or the writer's `workbench.colorCustomizations`
// restyles. A quote of any depth is `compmd.quote`.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

/** The theme colour of `style`, or none for a style this extension doesn't know. */
export function colorOf(style: string): string | undefined {
  if (/^compmd\.quote\.\d+$/.test(style)) return "compmd.quote";
  const leveled = /^compmd\.(heading|bullet)\.(\d)$/.exec(style);
  const color = leveled ? `compmd.${leveled[1]}${leveled[2]}` : style;
  return COLORS.has(color) ? color : undefined;
}

/** Whether `style` is a heading's, drawn bold. */
export const isHeading = (style: string): boolean => /^compmd\.heading\.\d$/.test(style);

/** The theme colours the extension contributes (`package.json`'s `contributes.colors`). */
export const COLORS: ReadonlySet<string> = new Set([
  "compmd.text",
  "compmd.heading1",
  "compmd.heading2",
  "compmd.heading3",
  "compmd.heading4",
  "compmd.heading5",
  "compmd.heading6",
  "compmd.heading.marker",
  "compmd.code.language",
  "compmd.code.fence",
  "compmd.code.inline",
  "compmd.rule",
  "compmd.bullet1",
  "compmd.bullet2",
  "compmd.bullet3",
  "compmd.bullet4",
  "compmd.checkbox.checked",
  "compmd.checkbox.unchecked",
  "compmd.quote",
  "compmd.callout.note",
  "compmd.callout.tip",
  "compmd.callout.important",
  "compmd.callout.warning",
  "compmd.callout.caution",
  "compmd.table.border",
  "compmd.container.border",
  "compmd.component",
  "compmd.slot",
  "compmd.param",
  "compmd.frontmatter.md",
  "compmd.frontmatter",
]);
