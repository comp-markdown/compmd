# @compmd/blog

A blog in [CompMD](https://compmd.dev/): a folder of CompMD documents made a static site, with a page per post, tags,
an Atom feed and comments. Every post is rendered by CompMD when the blog is built, so it reads as a page before any
script runs. The design is [docs/blog-tool.md](https://github.com/comp-markdown/compmd/blob/main/docs/blog-tool.md).

A post's host-language components, its own or from the blog's packs (`compmd.config.json`,
as any app's, read by [`@compmd/vite`](https://github.com/comp-markdown/compmd/tree/main/npm-packages/vite)), show their fallback in
the page as it was built, and are drawn live once its script loads, through the sandbox; a post without them loads no
script. Its tests open a live post in Chrome and WebKit.

**Versions:**
- **1.1.0:** on `@compmd/vite` 1.1.0; nothing else changed.
- **1.2.0:** on `@compmd/vite` 1.2.0: CompMD's player and post embeds open as the page draws, unless the blog's configuration says `"embeds": "confirm"`.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** on `@compmd/vite` 1.0.0, so the library packs a blog's installed packs need are offered without `compmd.config.json` listing them, and on the sandbox's 1.0.0, whose frames speak the protocol's version 9. `cblo --help` (`-h`) prints the usage, and an option `cblo` doesn't take prints it with exit code 2, instead of a crash. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** on the sandbox's 0.20.0, whose frames speak the protocol's version 8; nothing else changed.
- **0.19.0:** on the sandbox's 0.19.0, so a post's embeds show their provider's page (spec §7.4, `frame`); nothing else changed.
- **0.18.0:** a live post's `file` and `url` params are rebased as its images are, so a component reads a file next to the post (a Guitar Pro file for `guitar-tab`), not one a folder below.
- **0.17.0:** a post dated after the build's day, in the blog's `timezone` (new, `UTC` by default), is scheduled: `cblo build` leaves it out of every page and list until a build on its day, and `cblo dev` shows it with the drafts, marked *Scheduled* (`Post.scheduled`, `isPublished`; `readPosts` takes the build's `now`). Breaking, for code that imports its types: `Rendered` is `RenderedPost`, `Given` `RequestSettings`, `Placing` `PostLocation`.
- **0.16.0:** the list of posts shows each post's own social image beside it, when it has one other than the blog's default. `cblo dev` builds the blog once for a page and serves the files that page asks for from that build (`SharedBuild`, `isPagePath`), where it built it again for each, so a post with framed examples no longer runs dozens of builds at once. CompMD and Markdown are highlighted by CompMD's own grammar. On the other packages' 0.16.0.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before); the release's version, on the other packages' 0.15.0; nothing else changed.
- **0.14.0:** the release's version, on the other packages' 0.14.0; nothing else changed.
- **0.13.0:** the release's version, on the other packages' 0.13.0; nothing else changed.
- **0.12.0:** the release's version, on the other packages' 0.12.0; nothing else changed.
- **0.11.0:** a build that would write two things at one path (tags `C` and `C++`, a post named `tags`, a post's file named `feed.xml`) fails, naming both; a post's file name is its address, lowercase letters and digits joined by `-`, and a tag has a letter or digit; a day that isn't one of the calendar (`2026-13-45`) and a `lang` that isn't a language tag fail naming the post or `blog.config.json`; the feed's relative links and images are absolute; a post's files are its folder's text files, so a photo is no longer read as text nor inlined in a live post's page; `cblo new` dates a post by the writer's calendar, not UTC's; `cblo dev` refuses a `--port` that isn't a port number, and leads `/blog` to `/blog/`. `cblo dev` answers a request path it can't read (`%zz`, `//`) with 400 instead of stopping, answers only a `Host` of this machine (`localhost`, `127.0.0.1`, `[::1]`), so a page of another site can't read the drafts through DNS rebinding, and sends `nosniff`; drafts' files and dot files aren't published. `--out` is read against the blog's folder, and refused when it is the blog, holds it, or is inside its posts, since it is emptied first. New exports for a server of the blog's own: `outputFolder`, `contentTypeOf`, `isFromThisMachine`, `requestedPath`, `sendBadRequest` and `sendFile`. Breaking: a post whose file name breaks the new rule fails the build; `writeSite`'s `out` is read against the blog's folder, not the working directory; `cblo dev` refuses a request that names the machine by a network address.
- **0.10.0:** `cblo dev`'s open pages reload when a file of the blog is saved, told by server-sent events, never in what `cblo build` writes; the page's script is kept in a `ClientCache` the dev server owns, made again when the blog's packs change, and `blogSources` and `changeOf` say what a saved file changes, for a site's own dev server; a blog without `compmd.config.json` gives its posts its installed packs; a live post's relative images, links and font files resolve from the posts' folder, as in the built page; a post that writes `md.lang` or `md.dir` keeps them on its body; `cblo new` writes no heading, since the post's page shows its title; the README's Install section. Breaking: `BuildOptions.reuseClient` is gone; a site's dev server gives `clients`, a `ClientCache`, instead.
- **0.9.0:** a post's share image, `socialImage` in its frontmatter or the blog's `defaultSocialImage`, as `og:image` and a large Twitter card; the blog's own origin always allowed, and with `origins: "any"` in its `compmd.config.json` every origin, so no image asks the reader, and an image of an origin not allowed is a warning at build; a post's script only for the components it uses; a trusted pack's Svelte components built into the page's script; `sharedFiles`, files a site shares with its posts, and `fileFor`, `sendBlogFile` and `CONTENT_MARKER`, for a site that builds and serves its blog itself.
- **0.8.0:** the first version: `cblo new`, `cblo dev` and `cblo build`, the posts' pages, tags, an Atom feed and comments, each page within its size budget, and a post's host-language components drawn live. (`0.0.0` is a placeholder with no code.)

## Install

A new blog, in a folder of its own, with `@compmd/blog` as its dependency and the scripts to write, see and build it
([`@compmd/create-blog`](https://www.npmjs.com/package/@compmd/create-blog)):

```sh
npm create @compmd/blog my-blog
cd my-blog
npm install
npm run dev
```

Or the command on its own, for a blog you already have, run in the blog's folder:

```sh
npm install -g @compmd/blog   # then `cblo` in any folder
npx -p @compmd/blog cblo dev  # or without installing it: the package's name isn't the command's, hence `-p`
```

## A blog

```text
my-blog/
  blog.config.json          # the blog's title, address, author, language, comments
  posts/
    why-compmd.comp.md      # a post: its slug is its file's name
    why-compmd/             # its own files: images, data
  compmd.config.json        # optional: what its packs get beyond being installed, as any app's
  theme.css                 # optional: the blog's look, after the default's
  layout.html               # optional: its own page, with <!-- content --> where each page goes
```

```json
{
  "title": "Notes",
  "url": "https://example.com/blog/",
  "author": "Ada Lovelace",
  "lang": "en",
  "timezone": "Europe/London",
  "description": "Things written down.",
  "comments": { "giscus": { "repo": "ada/notes", "repoId": "R_…", "category": "Blog", "categoryId": "DIC_…" } },
  "defaultSocialImage": { "url": "card.png", "alt": "Notes, by Ada Lovelace" }
}
```

A post's images and remote data from the blog's own origin show without asking its readers; those of the origins its
`compmd.config.json` names in `origins` too, and with `"origins": "any"` every one, as for a site's own pages (spec
§15). An image from another origin shows its alt text, and the build says so.

A post's social image is the image a link to it shows on social sites and in chats (its Open Graph image, as a large
card): its own `socialImage`, in its frontmatter. `defaultSocialImage` is optional: the one every other page shows,
and a post without its own. Each has a `url`, an http(s) address or one in the blog (`card.png` is `posts/card.png`,
written at the blog's root), and an `alt`.

A post dated after today is scheduled: `cblo build` leaves it out of every page, the list, the tags, the feed, the
sitemap and `posts.json`, and `cblo dev` shows it with the drafts, marked *Scheduled*. Today is the day in the blog's
`timezone`, an IANA name, `UTC` when it has none. A static site changes only when it is built, so a scheduled post
appears with the first build on its day or after: a host that builds the blog can build it daily, such as a GitHub
Actions workflow with a `schedule` (the Author's Guide's chapter on a blog has one).

`comments` is optional, and names its provider: with `giscus`, the one there is so far, each post's comments are a
discussion of the repository's GitHub Discussions, through [giscus](https://giscus.app) (its page gives the ids), one
per post, loaded when a reader scrolls to them.

A post's frontmatter:

```yaml
---
title: Why CompMD
date: 2026-11-20             # a day; one still to come schedules it
summary: Markdown with the components it was missing.
tags: [design, intro]        # optional
author: Grace Hopper         # optional: the blog's author otherwise
updated: 2026-12-01          # optional: when it changed after it was published
draft: true                  # optional: shown by `cblo dev`, left out of `cblo build`
socialImage: {url: why-compmd/cover.png, alt: A page and its source}   # optional: the blog's default otherwise
---
```

## Commands

Run in the blog's folder:

```sh
cblo new "Why CompMD"        # posts/why-compmd.comp.md, a draft with its frontmatter filled in (--slug names it)
cblo dev                     # the blog at http://localhost:4321/, drafts included, its pages following each save (--no-drafts, --port)
cblo build                   # the blog as a static site, in dist/ (--out, read against the blog's folder, never the blog or its posts), without drafts, their files or dot files
cblo --help                  # the commands and their options (-h); an option it doesn't take is named, with them
```

`compmd-blog` is the same command.

## What it writes

- `/`, the posts, newest first; `/<slug>/`, each post; `/tags/` and `/tags/<tag>/`, the tags and their posts;
- `feed.xml`, an Atom feed of the latest 20 posts, with their HTML; `posts.json`, the posts as data, for a site to
  show the latest elsewhere; `sitemap.xml`; and each post's own files beside its page;
- when a post has host-language components, the page's script, and the sandbox's frames and the blog's packs under
  `compmd/`, with a `_headers` file giving them the headers they are served with, for a static host that reads one.

A post with an error fails the build, with its line and column. Its code blocks are highlighted by
[Shiki](https://shiki.style), light and dark. A post that explains a block a pack draws, a diagram say, shows its code
and its drawing together with `render=both` on the block, so the code is written once:

````md
```mermaid {render=both alt="Draft, then review, then published"}
graph LR; Draft --> Review --> Published
```
````

A post about CompMD shows CompMD and what it makes the same way, with ```` ```compmd {render=both} ````: the block is
a document of its own, whose inputs the reader can change.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/blog`: what the command is built from (building, serving and writing the blog, its posts and configuration), for a site that builds its blog in its own build.
- `cblo`: the command; its commands and flags are part of the surface, as its `--help` lists them. `compmd-blog` is the same command.

## Licence

Apache 2.0.
