---
title: "compmd is a registered Markdown variant"
date: 2026-12-19
summary: IANA has registered compmd in its Markdown Variants registry. A server or a tool can now say a file is CompMD with a registered name, text/markdown; variant=compmd, and a tool that doesn't know CompMD still knows it is Markdown.
tags: [spec, standards]
---

On December 16, IANA registered `compmd` in its
[Markdown Variants registry](https://www.iana.org/assignments/markdown-variants/markdown-variants.xhtml). Here is
[CompMD's entry](https://www.iana.org/assignments/markdown-variants/compmd).

## What the registry is

Markdown has many flavors, and a file doesn't say which one it is written in. [RFC 7763](https://www.rfc-editor.org/rfc/rfc7763.html)
fixes this for files sent over the web and by email. It gives Markdown its media type, `text/markdown`, with a
`variant` parameter that names the flavor. IANA keeps the list of those names, so that each one means one flavor.
CommonMark and GFM are on it, and now CompMD is too.

## What it means for your tools

A server that sends a CompMD document can say what it is:

```http
Content-Type: text/markdown; charset=UTF-8; variant=compmd
```

A tool that receives it knows it holds components, imports and data, and can process them. A tool that has never
heard of CompMD still sees `text/markdown`, and shows the file as Markdown. That works because CompMD is written to
stay readable in any Markdown renderer: each component falls back to plain Markdown.

The spec already gave this media type. What has changed is that the name is now registered: no other flavor
can take it, and it can't change.

## Where the spec says so

The [spec's §2](https://compmd.dev/spec/) gives the media type, `text/markdown; variant=compmd`, and now says that
`compmd` is registered, with a link to the entry. The registration's text points to the spec at
[compmd.dev/spec](https://compmd.dev/spec/), which always shows its latest version.

## Conclusion

If you serve CompMD files, or write a tool that reads them, send and look for `variant=compmd`. If you have questions,
tell me in the comments below, or in [an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Until next time...

Hakan Serce
