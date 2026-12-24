# @compmd/create-blog

Writes a new blog in [CompMD](https://compmd.dev/), built with
[`@compmd/blog`](https://github.com/comp-markdown/compmd/tree/main/npm-packages/blog): its configuration, a first post, and the
scripts to write, see and build it.

```sh
npm create @compmd/blog my-notes
cd my-notes
npm install
npm run dev
```

Options, after `--`: `--title "My notes"` (the folder's name by default), `--author "Ada Lovelace"` (git's
`user.name` by default), `--url https://example.com/notes/` (where it is published; set it later in
`blog.config.json` otherwise). It asks nothing, so it scripts the same way it runs. The new blog pins `@compmd/blog` at
this package's version, as the two are released together.

**Versions:**
- **1.1.0:** writing a blog on `@compmd/blog` 1.1.0; nothing else changed.
- **1.2.0:** writing a blog on `@compmd/blog` 1.2.0; nothing else changed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** writing a blog on `@compmd/blog` 1.0.0; nothing else changed. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** writing a blog on `@compmd/blog` 0.20.0; nothing else changed.
- **0.19.0:** writing a blog on `@compmd/blog` 0.19.0; nothing else changed.
- **0.18.0:** writing a blog on `@compmd/blog` 0.18.0, whose posts' components read the files next to them; nothing else changed.
- **0.17.0:** writing a blog on `@compmd/blog` 0.17.0, which schedules a post dated after the build's day; nothing else changed.
- **0.16.0:** writing a blog on `@compmd/blog` 0.16.0; nothing else changed.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before); writing a blog on `@compmd/blog` 0.15.0, with a blog's own code under Apache 2.0 too; nothing else changed.
- **0.14.0:** writing a blog on `@compmd/blog` 0.14.0; nothing else changed.
- **0.13.0:** writing a blog on `@compmd/blog` 0.13.0; nothing else changed.
- **0.12.0:** writing a blog on `@compmd/blog` 0.12.0; nothing else changed.
- **0.11.0:** `npm create @compmd/blog .` names the blog after the folder it is in, not `.`; the first post is dated by the writer's calendar, not UTC's; writing a blog on `@compmd/blog` 0.11.0.
- **0.10.0:** the first post has no heading of its own, since its page shows its title; writing a blog on `@compmd/blog` 0.10.0.
- **0.9.0:** the same as 0.8.0, writing a blog on `@compmd/blog` 0.9.0.
- **0.8.0:** the first version. (`0.0.0` is a placeholder with no code.)

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/create-blog`: `createBlog`, which writes a new blog into a folder, and the functions it is made of.
- `create-blog`: the command `npm create @compmd/blog` runs; its flags are part of the surface, as its `--help` lists them.

## Licence

Apache 2.0.
