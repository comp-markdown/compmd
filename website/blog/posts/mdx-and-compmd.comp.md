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

A harbour newsletter's week, as most documents are: paragraphs, with one thing that needs a component, a notice in a
box.

In MDX:

```mdx
---
title: Harbour notes
---

import { Callout } from "../components/Callout";

# Harbour notes

The regatta is on Saturday. Boats leave the north quay at ten, and the race finishes off the lighthouse around three.
Bring a coat: the forecast says wind from the west all afternoon.

<Callout type="warning">
  The north quay is closed for repairs until **Friday**. Moor at the south pontoon until then.
</Callout>

On Sunday the fish market moves into the old boathouse while its roof is mended. It opens at seven, as always, and
the café stays where it is.

Thanks to everyone who came to the clean-up last week: forty bags of rubbish, two shopping trolleys and one very
surprised crab.
```

In CompMD:

```compmd {render=both}
---
md:
  version: 1
title: Harbour notes
---

# Harbour notes

The regatta is on Saturday. Boats leave the north quay at ten, and the race finishes off the lighthouse around three.
Bring a coat: the forecast says wind from the west all afternoon.

::: box {padding=m border=subtle background=subtle}
The north quay is closed for repairs until **Friday**. Moor at the south pontoon until then.
::: /box

On Sunday the fish market moves into the old boathouse while its roof is mended. It opens at seven, as always, and
the café stays where it is.

Thanks to everyone who came to the clean-up last week: forty bags of rubbish, two shopping trolleys and one very
surprised crab.
```

For a page like this they look alike: the text is the text, and the difference is one notice. They are still not the
same kind of file, and the difference grows with what the page does: an MDX page that shows a list from data maps it
in JavaScript, where CompMD's `::: each` repeats Markdown.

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
