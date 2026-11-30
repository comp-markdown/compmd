// The calendar's look: months side by side, wrapping on a narrow page, each a grid of days; an event's days marked in
// the text's own colour, so it reads in light and dark; the events listed under the months. Whole on paper.
export const CALENDAR_CSS = `
.compmd-calendar { display: grid; gap: 1rem; font-variant-numeric: tabular-nums; }
.compmd-calendar-months { display: flex; flex-wrap: wrap; gap: 1rem 1.5rem; }
.compmd-calendar table { border-collapse: collapse; flex: 1 1 14rem; max-width: 22rem; text-align: center; }
.compmd-calendar caption { font-weight: 600; padding-block-end: 0.4rem; text-align: start; }
.compmd-calendar th { font-size: 0.75em; font-weight: 500; opacity: 0.7; padding-block-end: 0.25rem; }
.compmd-calendar td { padding: 0.2rem 0; }
.compmd-calendar td span { display: inline-block; min-width: 1.9em; line-height: 1.9em; border-radius: 50%; }
.compmd-calendar td.compmd-event span { background: color-mix(in srgb, currentColor 16%, transparent); font-weight: 700; }
.compmd-calendar ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; }
.compmd-calendar ol time { font-weight: 600; margin-inline-end: 0.6em; }
@media print { .compmd-calendar table, .compmd-calendar li { break-inside: avoid; } }
`;
