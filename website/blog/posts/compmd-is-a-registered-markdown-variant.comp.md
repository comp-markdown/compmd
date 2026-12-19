---
title: "CompMD has its own name at IANA 🏷️"
date: 2026-12-19
summary: "IANA has registered compmd in its Markdown Variants registry, the list of Markdown's flavors. So text/markdown; variant=compmd is now an official way to say a file is CompMD, and a tool that doesn't know CompMD still knows it is Markdown."
tags: [spec, standards]
---

A few days after [CompMD 1.0](https://compmd.dev/blog/compmd-1-0/), some good news arrived: on 16 December,
IANA registered `compmd` as a Markdown variant. **CompMD now has its own name, in the same list as CommonMark and
GFM!** 🎉 Here it is, [with all the others](https://www.iana.org/assignments/markdown-variants/markdown-variants.xhtml).

## Wait, what is IANA's list?

Markdown comes in many flavors, and a `.md` file doesn't tell you which one it is written in.
[RFC 7763](https://www.rfc-editor.org/rfc/rfc7763.html) helps with that for files sent over the web and by email. It
gives Markdown its media type, `text/markdown`, and a `variant` that names the flavor. IANA keeps the list of those
names, so that each one always means the same flavor. CompMD is on it now.

## What it means for you

When a server sends a CompMD document, it can say exactly what it is:

```http
Content-Type: text/markdown; charset=UTF-8; variant=compmd
```

A tool that knows CompMD sees that and knows the file has components, imports and data to process. And a tool that has
never heard of CompMD? It still sees `text/markdown`, and shows your file as Markdown. That's no accident: CompMD is
written to stay readable in any Markdown renderer, with every component falling back to plain Markdown.

The [spec](https://compmd.dev/spec/) already gave CompMD this media type. What's new is that the name is now
registered: no other flavor can take it, and it will never change. §2 of the spec now says so, with a link to the entry.

## What's next

If you serve CompMD files, or write a tool that reads them, go ahead and send and look for `variant=compmd`. And if
you build something with it, I'd love to hear about it, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Until next time...

Hakan Serce
