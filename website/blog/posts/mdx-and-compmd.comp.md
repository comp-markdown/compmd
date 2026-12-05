---
title: "MDX and CompMD"
date: 2026-12-12
summary: The same page written in both, and what each is good at. MDX makes a document a program; CompMD keeps it a document. When to pick which.
tags: [compmd, mdx, comparisons]
draft: true
---

People who hear "Markdown with components" think of MDX first, and they should: it is the best known way to put
components in Markdown, it is mature, and many documentation sites run on it. CompMD puts components in Markdown too,
and makes almost every choice the other way. This post writes one small page in both, then goes through where they
differ, and ends with when MDX is the better choice.

## One page, twice

A youth basketball league's weekly announcements, as a volunteer writes them: mostly text, with a few things a
component does better. Numbered steps to sign up for the summer camp, a QR code for the form on the noticeboard
print-out, this week's games from the season's list, the month on a calendar, and the rules folded away for whoever
needs them.

In MDX:

```mdx
---
title: "Riverside Youth Basketball: week 3"
---

import { Steps } from "../components/Steps";
import { Foldable } from "../components/Foldable";
import { QRCode } from "../components/QRCode";
import { Calendar } from "../components/Calendar";
import games from "./games.json";

# Riverside Youth Basketball: week 3

What a weekend. The Hornets won their first game of the season by two points, with a free throw in the last ten
seconds, and the Comets' new zone defence held the Rockets to twelve points in the first half. Thank you to every
parent who drove, scored, or sold cakes: the bake sale raised enough for new nets on both courts.

## This week's games

<ul>
  {games.slice(0, 3).map((game) => (
    <li key={game.match}>
      <strong>{game.match}</strong>, {game.day} at {game.time}, {game.court}
    </li>
  ))}
</ul>

Doors open half an hour before the first game. The car park behind the gym is closed for resurfacing, so please park
on Mill Lane and walk through the playground.

<Calendar events={games} date="day" title="match" month="2027-04" />

## Summer camp

The summer camp runs for a week in July, every morning from nine to twelve, for players from eight to fourteen.
Places go quickly, so sign up before the end of April:

<Steps>

1. Fill in the form, online or on paper at the front desk.
2. Pay the deposit of £20, which comes off the fee.
3. Bring a signed medical form on the first morning.

</Steps>

<QRCode value="https://example.org/riverside/camp" caption="value" />

<Foldable summary="Game day rules">
Every player plays at least one quarter. Coaches may call two time-outs a half. Parents cheer from the stands, not
the bench, and only for good play: no coaching from the sidelines.
</Foldable>
```

In CompMD:

```compmd {render=both}
---
md:
  version: 1
  import:
    - from: "@comp-markdown/calendar@0"
      names: [calendar]
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
games:
  - { day: "2027-04-10", time: "10:00", match: "Hornets vs Comets", court: "Court 1" }
  - { day: "2027-04-10", time: "11:30", match: "Rockets vs Lions", court: "Court 2" }
  - { day: "2027-04-11", time: "10:00", match: "Comets vs Rockets", court: "Court 1" }
  - { day: "2027-04-17", time: "10:00", match: "Lions vs Hornets", court: "Court 1" }
  - { day: "2027-04-24", time: "10:00", match: "Hornets vs Rockets", court: "Court 2" }
---

# Riverside Youth Basketball: week 3

What a weekend. The Hornets won their first game of the season by two points, with a free throw in the last ten
seconds, and the Comets' new zone defence held the Rockets to twelve points in the first half. Thank you to every
parent who drove, scored, or sold cakes: the bake sale raised enough for new nets on both courts.

## This week's games

::: each {in=(md.slice(md.doc.games, 0, 3)) as=game join=list}
- **{{game.match}}**, {{game.day}} at {{game.time}}, {{game.court}}
::: /each

Doors open half an hour before the first game. The car park behind the gym is closed for resurfacing, so please park
on Mill Lane and walk through the playground.

::: calendar {rows=(md.doc.games) date=day title=match month=2027-04}
- 10 April: Hornets vs Comets, Rockets vs Lions
- 11 April: Comets vs Rockets
- 17 April: Lions vs Hornets
- 24 April: Hornets vs Rockets
::: /calendar

## Summer camp

The summer camp runs for a week in July, every morning from nine to twelve, for players from eight to fourteen.
Places go quickly, so sign up before the end of April:

::: steps
1. Fill in the form, online or on paper at the front desk.
2. Pay the deposit of £20, which comes off the fee.
3. Bring a signed medical form on the first morning.
::: /steps

:: qr-code[[The camp's sign-up form](https://example.org/riverside/camp)] {value="https://example.org/riverside/camp" width=8rem caption=value}

::: foldable {summary="Game day rules"}
Every player plays at least one quarter. Coaches may call two time-outs a half. Parents cheer from the stands, not
the bench, and only for good play: no coaching from the sidelines.
::: /foldable
```

The text is the same in both, and most of each file is text. The difference is in the parts between: the MDX page
imports four components and a data file, and shows the games with a JavaScript `map`; the CompMD page names its two
packs in its frontmatter (`steps` and `foldable` are built in), keeps the games there as data, and repeats a Markdown
line for each with `::: each`. In a plain Markdown reader, the CompMD page's calendar is the list of dates written in
it, and the QR code is the link.

## A program, or a document

**An MDX file is a program.** It compiles to JavaScript: its `import` and `export` are JavaScript's, `{…}` holds any
JavaScript expression, and each tag is a JSX element, a function call. That is its strength: anything JavaScript can
do, a page can, with no new language to learn for someone who writes React.

**A CompMD file is a document.** Its frontmatter is data; `{{…}}` reads a value, and `(…)` computes one in a small
expression language (CEL's) with no statements, no functions of its own and no access to anything outside the
document. Its
components are named in the frontmatter's `import`, from a file or a pack, and the document only uses them. That is
its strength too: a writer who has never programmed can read and change it, and a tool can read it without running it.

## In a plain Markdown reader

Most of what people write is read where its own tools aren't: a repository's file view, an editor's preview, a search
result.

- **MDX** shows its source there: the `import` line and the JSX tags, and in a page that does more, its JavaScript. A
  reader sees code among the text.
- **CompMD** is written to degrade: `:::` lines and `{…}` lists read as plain text around the content, and a
  component's fallback, the text in `[…]`, is what it shows. In the page above, the notice reads as its sentence
  between two short lines. Not as nice as the page, but the words are all there, in order.

MDX also changes some of Markdown itself to make room for JSX: `<` and `{` have to be escaped in text, an HTML comment
is no longer one, and an indented line is no longer code. A Markdown file is often not valid MDX as it is. Almost any
Markdown file is valid CompMD as it is.

## Security: code in the document, or components in a sandbox

Because an MDX file is a program, building it runs it, with everything the build can reach: the file system, the
network, the environment's secrets. So MDX is for documents you trust as you trust your code, written by your own
team, reviewed as code is. Showing a document a reader sent is running a program a reader sent.

A CompMD document runs nothing: its expressions are evaluated by the processor, bounded in time and size, and can't
reach anything. Its components do run code, but the host decides which: a pack runs in a sandboxed frame by default,
with no network and no access to the page, the reader's data, or the other components, unless the host trusts it with
more. So a site can show documents its readers write, with components in them.

## Frameworks

MDX is tied to JSX: React, Preact, Vue through JSX, Solid. Its components are your framework's components, and that
is all the integration there is: no adapter, no boundary. Every popular documentation framework supports it.

A CompMD document doesn't know what draws its components. The processor (in Rust, and in the browser as WebAssembly)
gives a renderer an expanded tree, and a component is plain JavaScript, React or Svelte behind one small contract.
A pack written once works in a React site, a Svelte site, an editor's preview and a static blog. The price is that
boundary: a component gets values, not your app's objects.

## Side by side, with the others

MDX and CompMD aren't the only ways to put more than Markdown in a Markdown file. Markdoc, Stripe's, adds tags for a
documentation site; MyST adds directives for technical and scientific writing, in Sphinx and Jupyter Book; Quarto,
on Pandoc, adds fenced divs and runs code cells to make reports. As we understand each in December 2026 (corrections
welcome):

| | CompMD | MDX | Markdoc | MyST | Quarto |
|---|---|---|---|---|---|
| A component is written as | `::: name {…}` and `:: name[…]` | a JSX tag | `{% name … %}` | `:::{name}` or a ```` ```{name} ```` fence | a `::: {.class}` div, or a shortcode |
| The file is | a document | a JavaScript module | a document | a document | a document that runs code |
| Code in the document | none: expressions only, bounded | any JavaScript, run at build | none: variables and functions the host defines | none in the text; Python or JavaScript plugins at build | code cells (Python, R, Julia) run at build |
| Values and logic | expressions (CEL), `if`, `each`, data files | JavaScript | variables, functions, `if` tags | substitutions | the cells' output, Pandoc's metadata |
| Defining a component | in the document, in Markdown, or in JavaScript, React or Svelte | in JavaScript, JSX | in JavaScript, as a schema and a render | in Python or JavaScript, as a plugin | in Lua filters, or shortcodes |
| Untrusted authors | yes: components run in a sandbox | no | yes, with the host's tags | yes, with the site's plugins | no |
| In a plain Markdown reader | reads as text, with each component's fallback | JSX and JavaScript as text | tags as text | directives as text or code blocks | divs' text, without the cells' output |
| Renders with | React, Svelte, plain JavaScript; a static site | React and other JSX frameworks | React, or HTML | Sphinx, Jupyter Book, mystmd | Pandoc, to HTML, PDF, Word, slides |
| Built for | documents anyone writes, anywhere | React sites | documentation sites | technical and scientific writing | reports and papers from data |
| Mature since | weeks | 2018 | 2022 | 2020 | 2022 |

Each is good at what it was built for. Markdoc is the closest to CompMD in spirit, a document with no code in it,
but its tags are defined by the site that renders it, so a document means something only there; MyST and Quarto
are for writing that a build turns into a book or a report, with their own toolchains; MDX for pages that are part of
a React app.

## When MDX is the better choice

- **Your site is React, your writers are developers, and your pages are part of the app**: a page that calls your
  APIs, uses your state, or is half documentation and half application. MDX is your app's code with prose around it,
  and that is exactly what you want.
- **You need a one-off**: a page with logic no component has, written once, in the page itself.
- **You use a framework that already chose it**: Docusaurus, Nextra, Storybook's docs. Its ecosystem of plugins,
  themes and components is large and mature, and CompMD's is weeks old.

CompMD is the better choice when the documents are the point: written by people who aren't programmers, read in many
places, kept for years, or sent by readers you don't trust; and when the same document has to work in more than one
app.

Both can live side by side: CompMD's renderer draws a document into any element, an MDX page's included, and a
CompMD pack can wrap the React component you already have (`npm create @compmd/pack my-pack -- --from <package>`).
