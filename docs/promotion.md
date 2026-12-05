# Promoting CompMD

- **Status:** Proposed (2026-12-05), in review with the maintainer (CR-321). The tasks come from the list at its end,
  once it is agreed.

How people come to know CompMD: where it is announced, in what order, with what, and what each step takes. It follows
three blog posts on Hacker News that were flagged or hidden from view (2026-12), which showed that a post per release on
one site isn't a way to grow interest.

## Decisions

1. **The places people already gather for what CompMD gives them, one at a time.** Each editor's community first
   (Neovim, Emacs, VS Code, Helix and Zed), where CompMD's support is a tool its readers can use today; then
   Markdown's own communities, and those of MDX and the other Markdown tools, where people already want more from
   Markdown; then the communities of what CompMD is made with (Rust, tree-sitter); then newsletters and curated lists.
   One announcement in each place, a few days apart, each written for that place's readers, never the same text
   everywhere.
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
5. **People post, from their own accounts; agents draft.** Every announcement, submission, talk proposal and reply is
   the maintainer's, in their own words: communities and newsletters refuse automated or AI-written posts (This Week in
   Rust asks writing made with an LLM to say so), and a community reads its members, not a project. An agent drafts a
   text and checks each place's rules first (its rules on self-promotion, an account's age, a project's age or stars),
   as the editors' upstream entries are checked.
6. **Cross-posted with the blog as the original.** A post copied to dev.to or Hashnode names the blog's address as its
   canonical one, so search engines credit the blog.
7. **Measured by what people do, not by votes.** GitHub stars, npm downloads (the pack index's, CMD-534), the
   extensions' installs on the Marketplace and Open VSX, the playground's visits; read before and a week after each
   announcement.
8. **Talks where the audience writes documents or builds the tools.** A talk reaches people a post doesn't and stays
   online as a video: documentation writers (Write the Docs), the editors' own conferences (EmacsConf, Neovim's), Rust's
   (RustWeek), and FOSDEM's developer rooms. A proposal goes in when a call opens; the maintainer gives the talk.

## The steps

Each step: why there, the place's rules as found on 2026-12-05 (checked again when the step starts, since they change),
what is prepared, and when it is done. *Sources* at the end has the pages.

### 1. The repository as a landing page

- **Why:** every other step links here or to the playground; a visitor decides in a few seconds.
- **Prepare:** the README's top (what CompMD is in a sentence; one picture of a document beside its page; how to try it
  in a minute: the playground, an editor, `npm create @compmd/blog`); the repository's description and topics
  (`markdown`, `components`, `tree-sitter`, `language-server`, `static-site-generator`, `documentation`); a social
  preview image in the blog's social cards' design.
- **Who:** the agent writes the README and the image; the maintainer sets the description, topics and image on GitHub.
- **Done when:** the README's top and the social preview are live, and a link to the repository shows the card.

### 2. Hacker News: the flags

- **Why:** three posts from `compmd.dev` were flagged or hidden; until the moderators say why, any submission from the
  domain may be hidden too.
- **Rules:** the guidelines allow posting one's own work occasionally, not as an account's main use; asking for votes
  is against them, and a voting-ring detector keeps such posts off the front page.
- **Prepare:** nothing to post. The maintainer's question to hn@ycombinator.com (sent 2026-12) is followed up after a
  week without answer; meanwhile the account comments on other stories.
- **Done when:** the moderators have said whether the domain or the account is penalised, and what lifts it; their
  answer is recorded here (Step 12 waits for it).

### 3. Neovim

- **Where:** r/neovim.
- **Rules:** every post needs a flair; *Plugin* is the one for sharing a plugin (questions go under *Need Help*), and
  first-time plugin authors announce theirs under it. No rule on how often found; the live sidebar is read before
  posting.
- **Prepare:** a post for Neovim's readers: compmd.nvim (lazy.nvim spec, `:TSInstall compmd`), the document drawn in
  place, the preview, completion with each component's documentation; one GIF; links to the repository and the
  Neovim chapter of the Author's Guide.
- **Done when:** posted with the *Plugin* flair, and its comments answered in the first two days.

### 4. Emacs

- **Where:** r/emacs, and *Emacs News*, Sacha Chua's weekly, which picks links from r/emacs, and takes them by e-mail
  or a message on Mastodon (now also at emacs.news).
- **Prepare:** a post for Emacs's readers: compmd-ts-mode, eglot, the drawing, Doom's `package!` line; a short note
  to *Emacs News* with its link, a few days after the Neovim post.
- **Done when:** posted, the note sent, its comments answered.

### 5. VS Code

- **Where:** r/vscode; VSCodium's discussions; the VS Code community Discord, in its showcase channel if it has one.
- **Rules:** each one's rules read before posting; a Discord's showcase channel is the only place to share there.
- **Prepare:** the VS Code post (published 2026-12-05) as the link; a short text naming the Marketplace and Open VSX.
- **Done when:** posted in each, comments answered.

### 6. Markdown's communities

- **Where:** r/Markdown; CommonMark's forum (talk.commonmark.org); the Markdown Guide's tools directory
  (markdownguide.org/tools), whose entries are added as its repository's wiki says.
- **Why:** people who care how Markdown is written, and who know where it falls short: CompMD's angle is Markdown with
  components that still reads as Markdown, in any renderer.
- **Prepare:** a post on that angle with one document and its page; for CommonMark's forum, a thread in the category
  for implementations and extensions, on how CompMD extends CommonMark and GFM (its block and inline syntax, its
  degradation), not an advertisement; the Markdown Guide entry as its fields ask.
- **Done when:** posted, the entry proposed, comments answered.

### 7. The MDX post

- **What:** CMD-16, MDX and CompMD compared fairly, with the same document in both, and when MDX is the better choice.
- **Why here:** steps 8, 11 and 13 share it; it is the first problem-led post.
- **Done when:** published on the blog.

### 8. MDX's and Markdown tooling's communities

- **Where:** MDX's and unified's GitHub Discussions (their *show and tell* categories); Markdoc's and MyST's
  communities.
- **Rules:** a project's own forum is its users' place: the MDX post is shared as related work in their space, never
  as a rival's pitch; each forum's rules read first.
- **Done when:** shared where a *show and tell* or equivalent exists, comments answered.

### 9. Rust

- **Where:** *This Week in Rust* and r/rust.
- **Rules:** a submission is a pull request to the newsletter's repository, to its draft's section, or a message to
  its editors; one project per person a week; a *Project/Tooling Updates* item must say more than a changelog; writing
  made with an LLM says so.
- **Prepare:** a post on how CompMD is built in Rust (the processor on markdown-rs, CEL, the language server, the
  tree-sitter grammars and the clang 19 lexer fix, WebAssembly in the browser), then its item for *This Week in Rust*
  and a post on r/rust.
- **Done when:** the item merged into an issue, the r/rust post answered.

### 10. Curated lists

- **Where:** awesome-markdown, awesome-tree-sitter, awesome-neovim, and others where CompMD fits.
- **Rules:** each list's CONTRIBUTING file decides (stars, age, maturity); not read yet for these: the step starts by
  reading them, and a list CompMD doesn't meet yet waits.
- **Done when:** a pull request to each list whose rules CompMD meets, the others noted with when they could take it.

### 11. Newsletters

- **Where:** Console.dev; Changelog News; JavaScript Weekly and Frontend Focus.
- **Rules:** Console.dev features two or three developer tools a week, by its selection criteria (useful to
  developers, a developer its user, self-service, high quality, maintained, documented); suggestions by e-mail
  (hello@console.dev). The others' submission ways are read when the step starts.
- **Prepare:** one short submission each, with its angle: a developer tool (Console.dev), Markdown with components
  (Changelog), the sandbox and the renderer (JavaScript Weekly, Frontend Focus), each with the MDX post where it fits.
- **Done when:** sent; any feature recorded.

### 12. Show HN

- **Waits for:** step 2's answer, and steps 1 and 7.
- **Rules:** a Show HN is something one has made that others can try; not a landing page or a sign-up; its title
  starts with *Show HN*.
- **Prepare:** the title and the first comment, in the maintainer's words: what CompMD is, why, what to try first;
  the link to the playground (or the repository); a weekday morning, US time.
- **Done when:** posted, and its comments answered on the day.

### 13. Cross-posting

- **Where:** dev.to and Hashnode.
- **Rules:** dev.to takes the original's address in its `canonical_url` front matter; Hashnode has a canonical URL
  setting of its own, checked on each post, since cross-posting tools have set the wrong one.
- **Prepare:** the problem-led posts, first the MDX post, each with its canonical URL.
- **Done when:** each copy names the blog as its original.

### 14. Conferences

| Conference | Audience | Its call | What we'd propose |
|---|---|---|---|
| RustWeek 2027, Utrecht, 24–29 May | Rust | open, 1 Oct 2026 to **10 Jan 2027** | CompMD's processor and language server in Rust, and grammars clang can compile |
| Write the Docs Portland 2027 | documentation writers | not announced yet; Portland's 2026 call closed in January | documents with components that still read as Markdown |
| FOSDEM 2027, Brussels, 30–31 Jan | free software | developer rooms' calls mostly closed (devrooms chosen in October) | attend; a lightning talk if one is still open; a devroom talk at FOSDEM 2028 (proposals by October 2027) |
| EmacsConf 2027, online, December | Emacs | from June 2027, proposals by about September | CompMD in Emacs, drawn in place |
| Neovim's conference | Neovim | to be checked | CompMD in Neovim |
| RustConf 2027, Vancouver, 7–10 Sep | Rust | not open yet | as RustWeek's |

- **Prepare:** for each open call, a proposal in the maintainer's words (an abstract, an outline, what the audience
  takes home), from a draft.
- **Done when:** RustWeek's proposal is sent by 10 January; the others are entered in the plan's calendar for when
  their calls open.

## Measuring

Before each step and a week after: GitHub stars and the repository's traffic (its *Insights*), npm downloads of
`@compmd/lsp` and the packs, the extensions' installs on the Marketplace and Open VSX, and the website's visits. Kept in
a table in this document, one row per step.

## The tasks, proposed

What the steps become, once this list is agreed; then each goes into a sprint. All but P1's README work are done with
the maintainer.

- [ ] **P1. The repository as a landing page** (step 1)
  - [ ] the README's top: one sentence, the picture, how to try it
  - [ ] the picture: a document beside its page
  - [ ] the social preview image, in the social cards' design
  - [ ] the description and topics, set by the maintainer
- [ ] **P2. Hacker News's answer** (step 2)
  - [ ] a follow-up e-mail if no answer within a week
  - [ ] the answer recorded in this document
- [ ] **P3. RustWeek 2027's proposal** (step 14), by 10 January 2027
  - [ ] the call's rules read
  - [ ] the abstract and outline drafted, then rewritten by the maintainer
  - [ ] submitted
- [ ] **P4. The Neovim announcement** (step 3)
  - [ ] the sidebar's rules read
  - [ ] the post and its GIF drafted
  - [ ] posted with the *Plugin* flair; comments answered
- [ ] **P5. The Emacs announcement** (step 4)
  - [ ] r/emacs's rules read
  - [ ] the post drafted; posted
  - [ ] the note to *Emacs News* sent
- [ ] **P6. The VS Code announcement** (step 5)
  - [ ] r/vscode's, VSCodium's and the Discord's rules read
  - [ ] the post drafted; posted in each
- [ ] **P7. The Markdown announcement** (step 6)
  - [ ] r/Markdown's and CommonMark's forum's rules read
  - [ ] the post and the forum thread drafted; posted
  - [ ] the Markdown Guide's entry proposed as its wiki says
- [ ] **P8. The Markdown tooling announcement** (step 8), after CMD-16
  - [ ] the forums' rules read
  - [ ] shared in each *show and tell*
- [ ] **P9. The Rust post and announcement** (step 9)
  - [ ] the post on how CompMD is built, drafted and reviewed
  - [ ] the *This Week in Rust* pull request
  - [ ] the r/rust post
- [ ] **P10. The curated lists** (step 10)
  - [ ] each list's CONTRIBUTING read
  - [ ] a pull request to each that takes CompMD; the others noted
- [ ] **P11. The newsletters** (step 11)
  - [ ] each one's submission way read
  - [ ] one submission each, sent
- [ ] **P12. Show HN** (step 12), after P1, P2 and CMD-16
  - [ ] the title and first comment drafted, then rewritten by the maintainer
  - [ ] posted; comments answered on the day
- [ ] **P13. Cross-posting** (step 13), after CMD-16
  - [ ] dev.to and Hashnode accounts
  - [ ] each problem-led post copied, its canonical URL checked
- [ ] **P14. The conference calendar** (step 14)
  - [ ] Write the Docs 2027's and Neovim's conference's calls looked up
  - [ ] each call's opening date entered in this document, with what to propose
- [ ] **P15. The measurements** (Measuring)
  - [ ] the table's first row, before P4
  - [ ] a row a week after each announcement

The tasks made before this plan (CMD-555 to CMD-564, CMD-570 and CMD-571) are replaced by these: they are skipped, with
this document as the reason, once the list is agreed.

## Sources

Read on 2026-12-05.

- Hacker News: [the guidelines](https://news.ycombinator.com/newsguidelines.html), [Show HN's rules](https://news.ycombinator.com/showhn.html), [the FAQ](https://news.ycombinator.com/newsfaq.html).
- r/neovim: [its flairs](https://www.reddit.com/r/neovim/wiki/index/flairs).
- *Emacs News*: [Sacha Chua's Emacs News](https://sachachua.com/blog/emacs-news) and [its topic page](https://sachachua.com/topic/emacs-news/).
- *This Week in Rust*: [its README](https://github.com/rust-lang/this-week-in-rust).
- Console.dev: [its selection criteria](https://console.dev/selection-criteria) and [about page](https://console.dev/about).
- The Markdown Guide: [its tools](https://markdownguide.org/tools/) and [its repository](https://github.com/mattcone/markdown-guide).
- dev.to: [canonical URLs in its editor](https://dev.to/help/writing-editing-scheduling).
- FOSDEM 2027: [its news](https://fosdem.org/2027/news/) and [call for devrooms](https://fosdem.org/2027/news/call-for-devrooms/).
- Write the Docs: [Portland 2026's call](https://www.writethedocs.org/conf/portland/2026/news/announcing-cfp/).
- EmacsConf: [2026's call](https://emacsconf.org/2026/cfp/).
- RustWeek 2027: [its call for speakers](https://sessionize.com/rustweek-2027); RustConf: [rustconf.com](https://www.rustconf.com).
