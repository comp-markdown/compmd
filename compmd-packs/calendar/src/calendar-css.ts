// The calendar's layout, its look the host's: months side by side, wrapping on a narrow page, each a grid of days, the
// events listed under them. Colours, rounding and lines come from the theme's tokens (spec §9.4, §9.5), with their
// defaults where the host sets none, and the text is the host's font, so a host's theme, a hand-drawn one too, is the
// calendar's. Whole on paper.
export const CALENDAR_CSS = `
.compmd-calendar { display: grid; gap: var(--compmd-space-m, 1rem); font-variant-numeric: tabular-nums; }
.compmd-calendar-months { display: flex; flex-wrap: wrap; gap: var(--compmd-space-m, 1rem) var(--compmd-space-l, 1.5rem); }
.compmd-calendar table { border-collapse: collapse; flex: 1 1 14rem; max-width: 22rem; text-align: center; }
.compmd-calendar caption { font-weight: 600; padding-block-end: 0.4rem; text-align: start; }
.compmd-calendar th { font-size: 0.75em; font-weight: 500; color: var(--compmd-text-muted, color-mix(in srgb, currentColor 65%, transparent)); padding-block-end: 0.25rem; border-block-end: var(--compmd-border-subtle, 1px solid color-mix(in srgb, currentColor 20%, transparent)); }
.compmd-calendar td { padding: 0.2rem 0; }
.compmd-calendar td span { display: inline-block; min-width: 1.9em; line-height: 1.9em; border-radius: var(--compmd-radius-full, 9999px); }
.compmd-calendar td.compmd-event span { background: var(--compmd-surface-accent, color-mix(in srgb, var(--compmd-accent, #0969da) 12%, transparent)); color: var(--compmd-text-accent, var(--compmd-accent, #0969da)); font-weight: 700; }
.compmd-calendar ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; }
.compmd-calendar ol time { font-weight: 600; margin-inline-end: 0.6em; color: var(--compmd-text-accent, var(--compmd-accent, #0969da)); }
@media print { .compmd-calendar table, .compmd-calendar li { break-inside: avoid; } }
`;
