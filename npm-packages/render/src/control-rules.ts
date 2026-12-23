// The classes and base rules of a box's controls (docs/box-controls.md): the box holds a view that scrolls, the inside
// the drawing is in, the toolbar in its top end corner, the hand tool's layer and a live region. A button's tooltip
// shows beside the toolbar, at its start, so it stays in the box's height and never covers a button. The toolbar's and
// the tooltips' look is a host style's, by custom properties with fallbacks; on paper only the drawing shows, as it
// would without controls. The view is a stacking context of its own, so a drawing's layers, at whatever `z-index`
// (an editor's canvas), stay under the toolbar and the hand tool's layer beside it.

/** On a box that has controls: a grid of one cell, the view, which fills it. */
export const HAS_CONTROLS = "compmd-has-controls";
/** The view: what scrolls, holding the inside. */
export const VIEW = "compmd-view";
/** The inside: where the drawing is, scaled by the view's zoom. */
export const INSIDE = "compmd-inside";
/**
 * The custom property on the inside that holds the view's scale while it isn't 1, which inherits down to the drawing.
 * A frame in the inside cancels the inside's `zoom` with it and is scaled by a transform instead, so the frame's
 * document is told nothing (docs/box-controls.md, decision 4): a browser zooms a frame's document with its element,
 * and WebKit narrows its viewport too.
 */
export const VIEW_SCALE = "--compmd-view-scale";
/**
 * The custom properties, in CSS pixels, on an element in the inside that knows the drawing's natural size: a frame's
 * sizer, whose frame takes the box's size. The view takes the size from them, not from what the element holds, so a
 * frame as wide as the box once doesn't keep the box that wide.
 */
export const NATURAL_WIDTH = "--compmd-natural-width";
export const NATURAL_HEIGHT = "--compmd-natural-height";
/**
 * The custom properties, in CSS pixels, on the view that keep what it can scroll while the inside is measured without its
 * size and scale. A browser clamps a view with less to scroll, and WebKit then ends a smooth scroll under way. A side not
 * held is 1px: a box with no area adds nothing to scroll.
 */
export const HELD_WIDTH = "--compmd-held-width";
export const HELD_HEIGHT = "--compmd-held-height";
/** On a component's inside: the grid a component's box is (docs/sizing-components.md). */
export const COMPONENT_INSIDE = "compmd-component-inside";
export const TOOLBAR = "compmd-toolbar";
/** A toolbar button's tooltip, in the button. */
export const TOOLTIP = "compmd-tooltip";

/** On a button whose tooltip the reader closed with Escape, until the pointer leaves it or focus does. */
export const TOOLTIP_DISMISSED = "compmd-tooltip-dismissed";
/** The hand tool's layer over the view. */
export const HAND = "compmd-hand";
/** On the hand tool's layer while it drags. */
export const GRABBING = "compmd-grabbing";
/** The live region that says the view's scale. */
export const STATUS = "compmd-status";
/** What takes an expanded box's place in the page. */
export const PLACEHOLDER = "compmd-placeholder";
/**
 * On a component's box its component expanded (`context.expand`, spec §7.4), while it is over the window: the box has
 * the window's size, and what is in it is scaled by nothing.
 */
export const COMPONENT_EXPANDED = "compmd-component-expanded";

/** An expanded box over the window, whatever its own size params say. */
const OVER_WINDOW = "position: fixed !important; inset: 0 !important; margin: 0 !important; inline-size: auto !important; block-size: auto !important; min-inline-size: 0 !important; max-inline-size: none !important; min-block-size: 0 !important; max-block-size: none !important; aspect-ratio: auto !important; rotate: none !important; background: Canvas; color: CanvasText;";

const ACCENT = "var(--compmd-accent, #0969da)";

/**
 * The base rules of the controls. An expanded box (a popover) takes the window, whatever its own size params say, so
 * those are overridden there; everything else at one class or none, so a host's own rules win. A box its component
 * expanded loses the browser's popover border and padding, its own `padding` and `border` kept. Each rule with
 * `:popover-open` stands alone, so a browser without it drops that rule only.
 */
export const CONTROL_RULES = `
.${HAS_CONTROLS} { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
.${VIEW} { position: relative; overflow: auto; min-inline-size: 0; min-block-size: 0; isolation: isolate; }
.${VIEW}::after { content: ""; position: absolute; inset-block-start: 0; inset-inline-start: 0; inline-size: var(${HELD_WIDTH}, 1px); block-size: var(${HELD_HEIGHT}, 1px); visibility: hidden; pointer-events: none; }
.${VIEW}:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: -2px; }
.${INSIDE} { position: relative; box-sizing: border-box; block-size: 100%; min-block-size: 100%; }
.${COMPONENT_INSIDE} { display: grid; grid-template-columns: minmax(0, 1fr); grid-auto-rows: minmax(0, auto); }
:where(.${INSIDE}) > :first-child { margin-block-start: 0; }
:where(.${INSIDE}) > :last-child { margin-block-end: 0; }
.${TOOLBAR} { position: absolute; inset-block-start: 0.25rem; inset-inline-end: 0.25rem; z-index: 2; display: flex; gap: 2px; padding: 2px; background: var(--compmd-control-background, Canvas); color: var(--compmd-control-color, CanvasText); border: var(--compmd-control-border, 1px solid color-mix(in srgb, currentColor 20%, transparent)); border-radius: var(--compmd-radius-s, 4px); opacity: 0; transition: opacity 0.15s; }
.${HAS_CONTROLS}:hover > .${TOOLBAR}, .${HAS_CONTROLS}:focus-within > .${TOOLBAR} { opacity: 1; }
.${HAS_CONTROLS}:popover-open > .${TOOLBAR} { opacity: 1; }
@media (hover: none) { .${TOOLBAR} { opacity: 1; } }
.${TOOLBAR}[hidden], .${TOOLBAR} > [hidden], .${HAND}[hidden] { display: none; }
.${TOOLBAR} > button { display: inline-flex; align-items: center; justify-content: center; inline-size: 1.75rem; block-size: 1.75rem; margin: 0; padding: 0; border: 0; border-radius: var(--compmd-radius-s, 4px); background: transparent; color: inherit; font: inherit; cursor: pointer; }
.${TOOLBAR} > button:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
.${TOOLBAR} > button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 18%, transparent); }
.${TOOLBAR} > button:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 1px; }
.${TOOLBAR} svg { inline-size: 1rem; block-size: 1rem; }
.${TOOLTIP} { display: none; position: absolute; inset-block: 0; inset-inline-end: calc(100% + 0.25rem); block-size: fit-content; margin-block: auto; padding: 0.125rem 0.375rem; background: var(--compmd-control-background, Canvas); color: var(--compmd-control-color, CanvasText); border: var(--compmd-control-border, 1px solid color-mix(in srgb, currentColor 20%, transparent)); border-radius: var(--compmd-radius-s, 4px); font-size: 0.75rem; line-height: 1.25; white-space: nowrap; pointer-events: none; }
.${TOOLBAR} > button:not(.${TOOLTIP_DISMISSED}):hover > .${TOOLTIP}, .${TOOLBAR} > button:not(.${TOOLTIP_DISMISSED}):focus-visible > .${TOOLTIP} { display: block; }
.${HAND} { position: absolute; inset: 0; z-index: 1; cursor: grab; touch-action: none; }
.${HAND}.${GRABBING} { cursor: grabbing; }
.${STATUS} { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(100%); white-space: nowrap; }
.${HAS_CONTROLS}:popover-open { ${OVER_WINDOW} }
.${COMPONENT_EXPANDED}:popover-open { ${OVER_WINDOW} overflow: auto; overscroll-behavior: contain; }
:where(.${COMPONENT_EXPANDED}:popover-open) { padding: 0; border: 0; }
.${HAS_CONTROLS}:popover-open > .${VIEW} { overscroll-behavior: contain; }
@media print {
  .${TOOLBAR}, .${TOOLTIP}, .${HAND}, .${STATUS}, .${PLACEHOLDER} { display: none !important; }
  .${VIEW} { overflow: visible !important; }
  .${INSIDE} { zoom: 1 !important; ${VIEW_SCALE}: 1 !important; inline-size: auto !important; block-size: 100% !important; }
}
`;
