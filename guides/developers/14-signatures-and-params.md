# 14. Signatures and params

A component's signature says what a document may give it: its params, their types and defaults, and its slots. Hosts check every use against it before any code runs, so a mistake shows as a diagnostic on the line that made it, and the component gets only values of the types it declared. This chapter builds a pack of two components, a rating the reader sets and lanes of records, and goes through every type, slots, template slots, inputs and how a use is checked.

## The signature fence

An exported component written in code must have a signature (F029 otherwise), in a fence of the language `compmd` with `component=<name>` and the flag `signature`, in the pack's document. It holds YAML: `params`, a mapping of each param's name to its declaration, and `slots`, the slots it takes. A pack's document may declare several components, each imported from its own built module:

````md snippet=rating-pack/index.comp.md
---
md:
  import:
    - from: ./dist/rating.js
      names: [rating]
    - from: ./dist/lanes.js
      names: [lanes]
  export:
    pack: "@you/rating"
    version: "0.1.0"
    names: [rating, lanes]
---

# @you/rating

`rating`, a leaf the reader sets, bound to a number input: `:: rating[3 of 5 stars] {value=stars}`.

```compmd component=rating signature
params:
  value: input<number>
  max: number = 5
  size: small | large = small
  tint: color?
```

`lanes`, a container whose default slot is a template, once per record, in the lane of its `by` field.

```compmd component=lanes signature
params:
  rows: array
  by: string
  as: name
slots:
  default: {each: rows, as: as}
```
````

A component draws in its box, which the document sizes with the common params: `:: rating[3 of 5 stars] {value=stars width=8rem}`. It fits that box: it takes the box's width, and its height when the box has one, and a drawing with an aspect ratio of its own sits in it as `object-fit` and `object-position` say, which the component gets as `fit` (`contain`, `cover` or `fill`, and where it sits). So a component has no size params of its own, and a signature can't declare a common param, `class`, `id`, `lang` or `dir` (F013). A signature fence may end with a param list, which gives the box its defaults as a definition fence's does, the caller's params over them: ```` ```compmd component=rating signature {width=10rem max-width=100%} ````. A built module has no definition fence, so a pack's signature fence is where its box's defaults go. `@compmd/pack/component` has the two helpers for it: `fitBox(drawing, context.fit)` gives an SVG, an `img` or a `canvas` its box's size, scaled and placed as the fit says (in a box the author didn't size, `fit.sized` false, never below the drawing's natural width, so a wide diagram keeps its size and its box scrolls it), and `fillBox(element)` makes a drawing with no ratio of its own, which a script sizes from its box (a chart, a map), fill the box without what it drew last counting as its size. `draw` fits a drawing that is one SVG itself. `renders`, for code renderers, is [chapter 16](16-code-renderers.md)'s.

The build makes one module for each `./dist/<name>.js` the document imports, `dist/rating.js` from `src/rating.ts` and `dist/lanes.js` from `src/lanes.ts`. The rest of the pack is the template's, with its own name:

```json snippet=rating-pack/package.json
{
  "name": "@you/rating",
  "version": "0.1.0",
  "description": "A CompMD pack: a rating the reader sets, and lanes of records grouped by a field.",
  "keywords": ["compmd", "compmd-pack"],
  "license": "Apache-2.0",
  "type": "module",
  "compmd": "./index.comp.md",
  "files": ["dist", "index.comp.md", "README.md"],
  "scripts": {
    "build": "compmd-pack build",
    "dev": "compmd-pack dev",
    "test": "compmd-pack test",
    "lint": "tsc --noEmit",
    "prepublishOnly": "compmd-pack build && compmd-pack test"
  },
  "devDependencies": {
    "@compmd/pack": "0.3.0",
    "happy-dom": "21.0.3",
    "typescript": "6.0.3",
    "vitest": "5.0.5"
  }
}
```

```json snippet=rating-pack/tsconfig.json
{ "extends": "@compmd/pack/tsconfig.json", "include": ["src"] }
```

## Declarations

A declaration's short form is a YAML string, its type, then `?` when it is optional, then ` = ` and a default:

```text
max: number = 5
size: small | large = small
tint: color?
```

The long form is a mapping, for a default the short form can't write (one with `: ` in it, such as a JSON object, isn't a valid YAML string) or a description for editors:

```text
meta:
  type: object
  default: {source: survey, year: 2026}
  doc: Where the numbers come from
```

A type that isn't one of those below, such as a misspelt `numbr`, is F037 at the type's name. The param is kept, but takes any value unchecked, so the one mistake gives one diagnostic, not one at each use.

## The types

| Type | A document writes | The component gets |
|---|---|---|
| `string` | `title="Setup"`, or bare, `title=Setup` | the text |
| `number` | bare: `max=5`, `max=-0.5` | a number |
| `boolean` | `open=true`, `open=false`, or the flag `open` | `true` or `false` |
| `date` | `due=2026-10-21` | the text `2026-10-21` |
| `array` | JSON on one line: `values=[3, 5, 8]` | an array |
| `object` | JSON on one line: `meta={"year": 2026}` | an object |
| an enum, `small \| large` | one of its members, bare or quoted: `size=large` | the member, as text |
| `length` | `px`, `rem`, `em` or `%`, or `0`: `width=12rem` | the text |
| `space` | `none`, `s`, `m`, `l`, or a length | the text |
| `color` | a CSS color: `#b8860b`, `teal`, `oklch(0.7 0.1 200)` | the text |
| `tracks` | grid tracks: `"1fr 2fr"`, `"repeat(auto-fill, minmax(12rem, 1fr))"` | the text |
| `areas` | quoted rows of area names, all as long: `"'head head' 'side main'"` | the text |
| `surface` | `none`, `subtle`, `strong`, `accent`, or a CSS color | the text |
| `border` | `none`, `subtle`, `strong`, or a CSS border: `"1px solid #d0d7de"` | the text |
| `radius` | `none`, `s`, `m`, `l`, `full`, or a length | the text |
| `name` | a bare identifier, never read as an expression: `as=t` | the text |
| `input<type>` | the name of an input the document declares: `value=stars` | the input's value |

- **Any type but `name` and `input<…>` takes an expression**, `rows=(md.doc.tasks)`, checked by its type when the document is validated (F024 otherwise), and evaluated before the component sees it.
- **A number, a boolean and a name are written bare.** `max="5"` is F009: a quoted value is a string. A string may be written bare, and a quoted one may interpolate: `title="Step {{n}}"`.
- **Enum members are names**, written without quotes in the signature; a member with spaces needs the whole declaration quoted (`status: '"to do" | done = done'`). An enum has at least two members: a single name is a type name, so `size: small` is F037.
- **The CSS types are closed.** A value outside its grammar is F009, so no param passes raw CSS through. The component gets the text as written, and a token (`m`, `subtle`) is its to read: the host gives a component's own params no meaning.
- There are no other types: a list is an `array` and a record an `object`, whose contents the signature doesn't check. Slots are declared under `slots`, not as params.

## Defaults and required params

- A param with a default is optional: the component gets the default when the document doesn't give one. `max` is `5` in every use that doesn't say.
- A param whose type ends in `?` is optional with no value: when the document doesn't give it, it isn't in `params` at all, so its TypeScript type is optional (`tint?: string`).
- Any other param is required: a use without it is F010, and renders its fallback, so the component never sees a use that lacks it.

The component that reads them:

```ts snippet=rating-pack/src/rating.ts
import { component } from "@compmd/pack/component";

/** The params, as the signature in `index.comp.md` declares them: `tint` is optional, so it may be missing. */
export interface Params {
  value: number;
  max: number;
  size: "small" | "large";
  tint?: string;
}

export default component<Params>((target, { params, fallback, set }) => {
  const stars = document.createElement("span");
  stars.setAttribute("role", "group");
  stars.setAttribute("aria-label", fallback.text);
  target.append(stars);
  const draw = ({ value, max, size, tint }: Params) => {
    stars.style.fontSize = size === "large" ? "1.6em" : "1em";
    stars.style.color = tint ?? "inherit";
    stars.replaceChildren(
      ...Array.from({ length: max }, (_, i) => {
        const star = document.createElement("button");
        star.type = "button";
        star.textContent = i < value ? "★" : "☆";
        star.setAttribute("aria-label", `${String(i + 1)} of ${String(max)}`);
        // The reader's choice goes to the input `value` is bound to; the host renders again with it.
        star.addEventListener("click", () => {
          set("value", i + 1);
        });
        return star;
      }),
    );
  };
  draw(params);
  return {
    update: draw,
    destroy: () => {
      stars.remove();
    },
  };
});
```

The signature checks types and an enum's members, never what values mean together, or a number's range. `max=-3` is a number, so the component is the one to decide what a negative count draws: here, no stars. Params come from documents anyone writes, so treat them as untrusted input. Never put one in HTML as markup: `rating` writes text with `textContent`.

## Slots

`slots: [default, footer]` makes the component a container that takes a body, its content before the first `:: #footer` line the default slot, and what follows the footer. A component with no `slots` key takes no body: a use with one is F018, and the body follows the component as ordinary content. A slot the signature doesn't declare is F006, and its content joins the default slot.

The component gets each slot in `context.slots`, by name, and again as `update`'s second argument: a list of items, one per top-level block of the slot, each `{ element, component? }`. The host rendered each block into its `element`, a box of its own, and keeps it live, including the components inside it, whatever framework the parent uses. The component only places the elements in its own DOM: never copy their HTML. When the block is a component, `component` holds its name and params, so a tabs component can read its tabs' labels. Every slot is rendered up front, even what the component hides.

## Template slots

A template slot is rendered once per element of an array param, with a name the author picks for the element: a board that puts each card in its lane, a calendar that puts each event on its day. The slot's options name the array param (`each`) and a `name` param (`as`) of the same component:

```text
slots:
  default: {each: rows, as: as}
```

The component gets the slot as a list of instances instead of items, one per element: `{ value, items }`, the element and the blocks its template rendered.

```ts snippet=rating-pack/src/lanes.ts
import { component, type Slots } from "@compmd/pack/component";

/** The params, as the signature in `index.comp.md` declares them. `as` is the author's name for a record. */
export interface Params {
  rows: Record<string, unknown>[];
  by: string;
  as: string;
}

/** One instance of the template slot: its record, and the blocks the template rendered for it. */
interface Instance {
  value: unknown;
  items: { element: Element }[];
}

export default component<Params>((target, { params, slots }) => {
  const board = document.createElement("div");
  board.style.cssText = "display: flex; gap: 1rem; align-items: start;";
  target.append(board);
  const draw = ({ by }: Params, { default: instances = [] }: Slots) => {
    const lanes = new Map<string, HTMLElement>();
    for (const { value, items } of instances as Instance[]) {
      const field = (value as Record<string, unknown> | null)?.[by];
      const name = typeof field === "string" ? field : "";
      let lane = lanes.get(name);
      if (!lane) {
        lane = document.createElement("section");
        lane.append(Object.assign(document.createElement("h3"), { textContent: name }));
        lanes.set(name, lane);
      }
      // The renderer made these elements, and keeps what is in them live: the component only places them.
      lane.append(...items.map(({ element }) => element));
    }
    board.replaceChildren(...lanes.values());
  };
  draw(params, slots);
  return {
    update: draw,
    destroy: () => {
      board.remove();
    },
  };
});
```

`rows` is typed `Record<string, unknown>[]` for reading, but an `array` may hold anything a document gives, so `lanes` checks each field before it uses it. Its test builds the instances a renderer would give:

```ts snippet=rating-pack/src/lanes.test.ts
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import mount from "./lanes.ts";

/** A template slot's instance, as the renderer gives it: a record, and an element for what its template rendered. */
const instance = (title: string, status: string) => ({ value: { title, status }, items: [{ element: Object.assign(document.createElement("p"), { textContent: title }) }] });

describe("lanes", () => {
  it("puts each record's rendered template in the lane of its field, lanes in the order they first appear", () => {
    const rows = [
      { title: "Write", status: "doing" },
      { title: "Plan", status: "done" },
      { title: "Review", status: "doing" },
    ];
    const slots = { default: rows.map(({ title, status }) => instance(title, status)) };
    const shown = mountForTest(mount, { params: { rows, by: "status", as: "t" }, slots });
    const lanes = [...shown.target.querySelectorAll("section")].map((lane) => lane.textContent);
    expect(lanes).toEqual(["doingWriteReview", "donePlan"]);
    shown.destroy();
  });
});
```

## Inputs and set

Components have one output: changing an input the document binds to them. A param declared `input<number>` is given the name of an input the document declares, and the component gets that input's current value. `set("value", 4)` changes the input; the host processes the document again with the new value and updates every component that depends on it. A document using both components:

```text
---
md:
  import:
    - from: "@you/rating@0"
      names: [rating, lanes]
  inputs:
    stars: number = 3
tasks:
  - {title: Write the outline, status: doing}
  - {title: Ask for a review, status: waiting}
  - {title: Draft the first part, status: doing}
---

:: rating[3 of 5 stars] {value=stars size=large}

::: lanes {rows=(md.doc.tasks) by=status as=t}
**{{t.title}}**
::: /lanes
```

`rating` gets `{ value: 3, size: "large", max: 5 }`, then 4 once the reader chooses the fourth star. `lanes` gets three instances, each rendered from `**{{t.title}}**` with `t` its record: `t` is the author's name, resolved in the document, so the component never sees the template, only what it rendered.

- **The binding is checked:** a name no input under `md.inputs` declares, or an input of another type, is F030. `input<enum>` binds an input of any enum, and `input<small | large>` only one with exactly those members, in that order.
- **`set` is refused** for a param that isn't bound to an input, and during `update`: in `@compmd/render` it throws. Call it from what the reader does, as `rating` does from a click.
- **A value of the wrong type isn't the component's to send.** `set` sends any value; the host gives it to the processor as the input's value, and the spec has the processor use the input's default instead of a value that doesn't match its type (spec [§8.7](https://compmd.dev/spec/#87-inputs)).
- **An input a component can change can't choose what is loaded:** a data `from` that interpolates it is F031, so component code can't send data out through it.

The test names the params bound to an input, and reads what the component set:

```ts snippet=rating-pack/src/rating.test.ts
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import mount from "./rating.ts";

describe("rating", () => {
  it("draws its value of its max, and sets the bound input when a star is chosen", () => {
    const shown = mountForTest(mount, { params: { value: 3, max: 5, size: "small" }, fallback: "3 of 5 stars", inputs: ["value"] });
    const stars = () => [...shown.target.querySelectorAll("button")];
    expect(stars().map((star) => star.textContent).join("")).toBe("★★★☆☆");
    stars()[4]?.click();
    expect(shown.sets).toEqual([{ param: "value", value: 5 }]);
    shown.update({ value: 5, max: 5, size: "large", tint: "#b8860b" });
    expect(stars().map((star) => star.textContent).join("")).toBe("★★★★★");
    shown.destroy();
  });
});
```

## Fallbacks

Every use has a fallback, which the component gets as `fallback`: a leaf's or an inline component's text in `[…]`, a container's slots as plain Markdown. It is what a plain renderer shows, what a host shows when the component can't render, and the component's text alternative, `fallback.text`. A leaf without one is W101: plain renderers show nothing, and the component has no text alternative. Write it as a sentence that says what the component shows: `3 of 5 stars`, not `rating`.

The fallback is in a document's hands, so don't rely on it for anything but text.

## On paper

A page prints as it renders ([the design](https://github.com/comp-markdown/compmd/blob/main/docs/printing.md)): light, each component as it draws itself, kept whole on a page where it fits, frames included, since the sandbox sizes each frame to what it shows. A component prints well when it does four things:

- **It follows `scheme`.** Paper is light: when printing starts, the renderer sets `context.scheme` to `light` and calls `update`, and sets it back after. A component that picks its colours from the scheme prints in its light ones.
- **It says when it is still drawing.** A host's `view.print()` (chapter 7) waits for the page to settle, so a drawing that finishes after `mount` or `update` returned goes through `context.busy(work)`, or it prints half drawn. The browser's own ⌘P can't wait: it prints what is there.
- **It shows all it has.** Its box grows to what it draws; content in a scrolling area of its own prints only the part in view.
- **It hides what paper can't use.** Buttons, a zoom control, a hover hint: its own `@media print` styles hide them.

````md
```js component=meter
export default function mount(target, context) {
  const draw = (params) => {
    target.textContent = `${String(params.value)} %`;
    target.style.color = context.scheme === "dark" ? "#e4e9ef" : "#1b2430";
  };
  draw(context.params);
  return { update: (params) => draw(params) };
}
```

```compmd component=meter signature
params:
  value: number
```

:: meter[Done: 40 %] {value=40}
````

A component that means nothing on paper, an interactive map or a video, prints its fallback instead, with `print: fallback` in its signature fence:

````md
```js component=route-map
export default function mount(target, { params }) {
  target.textContent = `A map of ${params.from} to ${params.to}`;
}
```

```compmd component=route-map signature
params:
  from: string
  to: string
print: fallback
```

:: route-map[The walk from the station to the garden, ten minutes along the canal] {from=station to=garden}
````

On screen it draws itself; printed, each use shows its fallback: a leaf's text, a container's slots as plain Markdown, so tabs print every tab. The renderer keeps that fallback beside the component's box and swaps them on paper; a container's slots are rendered a second time for it, so components inside them mount twice. `print: drawn`, the default, prints the component as it draws; any other value is W122, and so is `print` in a `compmd` definition, whose Markdown prints as it renders.

## Documentation

A signature documents its component for the people who use it (spec [§7.3](https://compmd.dev/spec/#73-signatures-and-type-declarations)): `doc`, what the component is and when to use it; a `doc` on each param written in the long form, and on each slot, with `slots` as a mapping; and `examples`, CompMD that uses it. An editor shows them where the component is used: a hover on its name shows its `doc`, its params and slots with theirs, and its examples, and completion and signature help show the `doc`s too ([chapter 24](24-the-language-server.md)). Each `doc` is Markdown, shown as written.

````md
```js component=meter
export default function mount(target, context) {
  const draw = (params) => {
    target.textContent = `${String(params.value)} %`;
  };
  draw(context.params);
  return { update: (params) => draw(params) };
}
```

```compmd component=meter signature
doc: How far along something is, as a percentage.
params:
  value:
    type: number
    doc: The percentage, from 0 to 100.
examples:
  - |
    :: meter[Done: 40 %] {value=40}
```

:: meter[Done: 70 %] {value=70}
````

Each example is processed as an example ([the Author's Guide, chapter 17](../authors/17-code-blocks-a-pack-draws.md#compmd-beside-what-it-makes)) with the document that holds the signature, in which that document's components are named as they are there: so an example of a `timeline` can use its `event`. Its mistakes are the document's diagnostics, at their place in the signature when it is written as a literal block (`- |`), and a pack's build fails on one that doesn't work. A `doc` that isn't text, or `examples` that isn't a list of texts, is W127, and is left out.

The editor's preview draws each example under its definition, its source then what it draws, as you write it; the Developer Tools do too, and their **Components** tab draws the examples of each component the document uses under it, the built-ins' among them. A page a host renders shows none of them: the processor puts them in the tree only when a tool asks, `definitionExamples: true` for the document's own and `componentExamples: true` for those of the components it uses (spec §12.3).

## How a use is checked

Hosts validate every use against its component's signature after resolving the document's imports and before loading data or running code (spec [§5.3](https://compmd.dev/spec/#53-validation)). Each diagnostic points at the param, not the whole line, and the document still renders:

| Code | When | What renders |
|---|---|---|
| F008 | a param the signature doesn't declare, and isn't a common param, `class`, `id`, `lang` or `dir`; or a breakpoint a param doesn't take (a component's own params take none) | the param is ignored |
| F009 | a value outside its type: `max=many`, `max="5"`, an enum's non-member, an expression where a `name` or an input is bound | the param is treated as absent: its default, or the fallback when it is required |
| F010 | a required param missing | the fallback |
| F024 | an expression whose type isn't the param's | as F009 |
| F030 | an `input<…>` param naming no declared input, or one of another type | the fallback |
| F006 | a slot the signature doesn't declare | its content joins the default slot |
| F018 | a body given to a component with no slots | the body follows it as ordinary content |

F008 and F009 suggest the nearest name or token when a value looks misspelt, with a fix an editor offers. One mistake gives one diagnostic: a required param whose value was refused isn't reported missing again. A document with a mistake in each use:

```text
---
md:
  import:
    - from: "@you/rating@0"
      names: [rating]
  inputs:
    stars: number = 3
    note: string = ""
---

:: rating[Stars] {value=stars colour=gold}

:: rating[Stars] {value=stars max=many}

:: rating[Stars] {value=stars size=huge}

:: rating[Stars] {max=4}

:: rating[Stars] {value=note}
```

gives F008 (`rating` has no param `colour`, so it is ignored), F009 twice (`max` takes a number, `size` takes `small` or `large`), F010 (`rating` needs `value`) and F030 (`value` binds a number, but `note` is a string). The first three uses render the component, with the bad params left out; the last two render `Stars`.

Next: [React, Svelte and libraries](15-react-svelte-and-libraries.md), rendering a framework inside `mount`, and what a pack bundles.
