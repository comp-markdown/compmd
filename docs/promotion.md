# Promoting CompMD

- **Status:** Proposed (2026-12-05), for review with the maintainer. Each step is a task of its own (label `promotion`).

How people come to know CompMD: where it is announced, in what order, and with what. It follows three blog posts on
Hacker News that were flagged or hidden from view (2026-12), which showed that a post per release on one site isn't a
way to grow interest.

## Decisions

1. **The places people already gather for what CompMD gives them, one at a time.** Each editor's community first
   (Neovim, Emacs, VS Code, Helix and Zed), where CompMD's support is a tool its readers can use today; then
   Markdown's own communities, and those of MDX and the other Markdown tools, where people already want more from
   Markdown; then the communities of what CompMD is made with (Rust, tree-sitter); then newsletters and curated lists. One
   announcement in each place, a few days apart, each written for that place's readers, never the same text everywhere.
2. **Hacker News once, as a Show HN, and only when it is allowed.** First the answer of HN's moderators
   (hn@ycombinator.com) on whether `compmd.dev` or the account is penalised, and what lifts it; no submission from the
   domain until then, never a request for votes and never another account. Then one Show HN, of something a reader
   tries in a minute (the playground, or the repository), not a blog post; and the account takes part in other
   discussions, so it isn't one that only links to its own site.
3. **Posts that start from a problem, not from a release.** A post a reader shares is one that answers what they
   already ask: Markdown with components without JSX, MDX and CompMD compared (CMD-16), design notes with a diagram
   beside their text. A release's news goes in its post and its READMEs; the posts shared are the problem-led ones.
4. **The repository is the landing page.** Most links end on GitHub, so its README shows a document and its page in
   one picture and says how to try it, the repository has its topics and a social preview, and every announcement
   links to it or to the playground.
5. **People post, from their own accounts; agents draft.** Every announcement, submission and reply is the
   maintainer's, in their own words: communities and newsletters refuse automated or AI-written posts, and a community
   reads its members, not a project. An agent drafts a text and checks each place's rules first (its rules on
   self-promotion, an account's age, a project's age or stars), as the editors' upstream entries are checked.
6. **Cross-posted with the blog as the original.** A post copied to dev.to or Hashnode names the blog's address as its
   canonical one, so search engines credit the blog.
7. **Measured by what people do, not by votes.** GitHub stars, npm downloads (the pack index's, CMD-534), the
   extensions' installs on the Marketplace and Open VSX, the playground's visits; read before and a week after each
   announcement.

## The order

| Step | Where | With | Task |
|---|---|---|---|
| 1 | GitHub | the README's picture, topics, the social preview | the repository as a landing page |
| 2 | Hacker News | the moderators' answer | following up the flags |
| 3 | r/neovim | compmd.nvim, the document drawn in place, the preview | the Neovim announcement |
| 4 | Emacs News, r/emacs | compmd-ts-mode | the Emacs announcement |
| 5 | VS Code's communities: r/vscode, VSCodium's discussions, the VS Code community Discord | the extension, on the Marketplace and Open VSX | the VS Code announcement |
| 6 | Markdown's communities: r/Markdown, CommonMark's forum (talk.commonmark.org), the Markdown Guide's tools | Markdown with components that reads as Markdown | the Markdown announcement |
| 7 | the blog | MDX and CompMD (CMD-16) | (CMD-16) |
| 8 | MDX's and Markdown tooling's communities: MDX's and unified's GitHub Discussions (*show and tell*), Markdoc's and MyST's | the MDX post, as related work, not as a rival's pitch | the Markdown tooling announcement |
| 9 | This Week in Rust, r/rust | the processor, the language server, the grammars | the Rust announcement |
| 10 | curated lists | awesome-markdown, awesome-tree-sitter, awesome-neovim, and others whose rules CompMD meets | the lists |
| 11 | newsletters | Console.dev, Changelog News, JavaScript Weekly, Frontend Focus | the newsletters |
| 12 | Hacker News | a Show HN of the playground | the Show HN |
| 13 | dev.to, Hashnode | the problem-led posts, canonical to the blog | cross-posting |

Helix and Zed get theirs with Zed's listing (CMD-547) and Helix's entry (CMD-433), when CompMD installs there as it
does elsewhere.
