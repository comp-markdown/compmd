# The CompMD blog

**Status: accepted (2026-11-17).** A blog on [the website](design.md), at `/blog/`, for what doesn't fit the spec or
the guides: why CompMD is as it is, where it is going, how it compares with what else there is, and what each release
brings. Its first posts are *Why CompMD*, *Where CompMD is, and its roadmap*, and *MDX and CompMD*. It is built with
[`@compmd/blog`](../../docs/blog-tool.md), CompMD's blog tool, as its first user.

## Decisions

1. **The blog is a folder of the website, `website/blog/`, as `@compmd/blog` reads one**: its posts in `posts/`, each a
   CompMD document (`why-compmd.comp.md`), its `blog.config.json` (the title "The CompMD blog", the address
   `https://compmd.dev/blog/`, the author), and the site's `compmd.config.json` for packs, so a post can use the site's
   own pack (`content/app/`) as the landing page does. A post's frontmatter is the tool's: `title`, `date`, `summary`,
   and optional `author`, `updated`, `tags`, `draft` and `socialImage`, the card a link to the post shows, which the
   list shows beside it too (CMD-537).

2. **The site's build builds the blog with `@compmd/blog`'s `buildSite`**, the code `cblo build` runs, into
   `dist/blog/`, beside the guides and the spec (changed 2026-11-19, from running `cblo build` and `cblo dev`). Its dev
   server builds it in the same way for each page asked for, drafts included, as the guides are, with no second
   server to run; the files that page asks for, its frames' files among them, come from the same build, which a change
   of a file the server watches drops too (changed 2026-12-02, CMD-536: one build for each file asked for ran dozens side
   by side for a post with framed examples, and ran the server out of memory). A save in `blog/`, or in a file the site shares with its posts, reloads the blog's open pages, and
   only those, by an event on Vite's own channel, and the page's script is kept in a `ClientCache` of the dev server's (changed 2026-11-23,
   [the tool's decision 3](../../docs/blog-tool.md)).

3. **It looks like the rest of the site.** Its layout is made as the site is built, from the site's own header, with
   "Blog" beside the guides and the spec, and its footer (`src/BlogLayout.svelte`), so it never drifts from them; and its
   `theme.css` gives the blog tool's colours the site's tokens, light and dark.

4. **Tags from the start**: each post names a few (`release`, `design`, `comparison`), the tool writes their pages at
   `/blog/tags/<tag>/`, and the feed carries them.

5. **Comments with giscus** (decided 2026-11-17): each post has a discussion of its own in this repository's GitHub
   Discussions, so readers talk where the project's developers already are, with no tracking and no ads.
   - **One discussion per post**, found by the post's path (giscus's `pathname` mapping, with strict matching, so two
     posts never share one), and created when its first comment is written.
   - **In a category of their own, "Blog"**, of the *Announcements* type: only maintainers, and giscus's app for them,
     start discussions there, so it holds the posts' discussions and nothing else; readers comment in them.
   - It needs Discussions turned on for the repository, the "Blog" category, and the giscus app installed on it, all by
     the repository's owner; the category's id goes in `blog.config.json`.
   - A writer starts a post with `cblo new`, and sees the blog as it will be built with `cblo dev --no-drafts`.

6. **Part of the site, as the guides are**: its pages in the sitemap and in the site's search (each post from one
   heading to the next), checked by `pnpm check` (light and dark, desktop and phone, styled before their script, their
   links, the feed found from the pages) and within the landing page's budgets: at most 100 KB gzipped before their live
   parts, and the largest paint within 1 s on a mid-range phone over fast 3G. The comments load only when scrolled to,
   so they count against neither.

7. **This change sets the blog up, with one short post that says what it is for**; the three first posts are a change
   each, so each is reviewed as it is written. It comes after `@compmd/blog` is built.

## Not in this change

- A "Latest from the blog" line on the landing page, once there are posts worth pointing to: the site's own feature,
  which needs nothing more from the tool, since it reads the latest posts from the blog's `posts.json` at build time.
