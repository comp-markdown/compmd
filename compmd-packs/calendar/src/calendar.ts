// `calendar`: a month, or several side by side, with the days of events marked, and the events listed under them by
// date (docs/first-components.md, Calendar), strict. Its body is the author's list of the events, its fallback (spec
// §4.5), which it doesn't show: it draws from `rows`. Day and month names, and the day weeks start on, are the box's
// language's.
import { component, DrawingSheet, type Context } from "@compmd/pack/component";
import { CALENDAR_CSS } from "./calendar-css.ts";
import { eventsOf, eventsOn, type CalendarEvent, type Row } from "./events.ts";
import { firstDayOf, isoDate, monthOf, monthsFrom, weekFrom, weeksOf, type Month } from "./months.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  date: string;
  title: string;
  end?: string;
  month?: string;
  months: number;
}

/** Dates in UTC, as the calendar counts them. */
const inUtc = (lang: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...options, timeZone: "UTC" });
const at = (date: string) => new Date(`${date}T00:00:00Z`);

/** The first month shown: the use's `month`, else the first event's, else this one. */
function firstMonth(params: Params, events: readonly CalendarEvent[]): Month {
  if (params.month !== undefined) {
    const named = monthOf(params.month);
    if (!named) throw new Error(`\`month\` is ${params.month}: write it as 2026-03`);
    return named;
  }
  const first = events[0]?.start ?? new Date().toISOString().slice(0, 7);
  return monthOf(first.slice(0, 7)) ?? { year: 2026, month: 1 };
}

/** `month`'s grid, in `lang`, its event days marked with their titles. */
function monthTable(month: Month, events: readonly CalendarEvent[], lang: string): HTMLTableElement {
  const table = document.createElement("table");
  table.createCaption().textContent = inUtc(lang, { month: "long", year: "numeric" }).format(at(isoDate(month, 1)));
  const firstDay = firstDayOf(lang);
  const head = table.createTHead().insertRow();
  const short = inUtc(lang, { weekday: "short" });
  const long = inUtc(lang, { weekday: "long" });
  for (const day of weekFrom(firstDay)) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.abbr = long.format(at(day));
    cell.textContent = short.format(at(day));
    head.append(cell);
  }
  const body = table.createTBody();
  const number = inUtc(lang, { day: "numeric" });
  for (const week of weeksOf(month, firstDay)) {
    const row = body.insertRow();
    for (const date of week) {
      const cell = row.insertCell();
      if (date === undefined) continue;
      const day = cell.appendChild(document.createElement("span"));
      day.textContent = number.format(at(date));
      const on = eventsOn(events, date);
      if (on.length === 0) continue;
      cell.className = "compmd-event";
      cell.title = on.map(({ title }) => title).join(", ");
    }
  }
  return table;
}

/** The events of the months shown, as a list by date, each date written in `lang`. */
function eventList(events: readonly CalendarEvent[], shown: readonly Month[], lang: string): HTMLOListElement {
  const first = isoDate(shown[0] ?? { year: 1, month: 1 }, 1);
  const last = shown.at(-1);
  const end = last ? isoDate(last, new Date(Date.UTC(last.year, last.month, 0)).getUTCDate()) : first;
  const day = inUtc(lang, { day: "numeric", month: "long" });
  const list = document.createElement("ol");
  for (const event of events.filter(({ start, end: until }) => until >= first && start <= end)) {
    const item = list.appendChild(document.createElement("li"));
    const time = item.appendChild(document.createElement("time"));
    time.dateTime = event.start;
    time.textContent = event.end === event.start ? day.format(at(event.start)) : day.formatRange(at(event.start), at(event.end));
    item.append(event.title);
  }
  return list;
}

export default component<Params>((target, context: Context<Params>) => {
  const box = target.ownerDocument.createElement("div");
  box.className = "compmd-calendar";
  target.append(box);
  const sheet = new DrawingSheet(target);
  sheet.replace(CALENDAR_CSS, box);
  const draw = (params: Params) => {
    try {
      const events = eventsOf(params.rows, { date: params.date, title: params.title, end: params.end });
      const shown = monthsFrom(firstMonth(params, events), params.months);
      const months = document.createElement("div");
      months.className = "compmd-calendar-months";
      months.append(...shown.map((month) => monthTable(month, events, context.lang)));
      box.replaceChildren(months, eventList(events, shown, context.lang));
    } catch (error) {
      context.fail(error instanceof Error ? error.message : String(error));
    }
  };
  draw(context.params);
  return {
    update: draw,
    destroy: () => {
      sheet.drop();
      target.replaceChildren();
    },
  };
});
