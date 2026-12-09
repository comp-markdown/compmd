## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-03T06:11:35Z · c1
  Just a quick check, this seems to ask for extensions to handle their languages only: https://zed.dev/docs/extensions/publishing/prerequisites

  can you double check?
  - **claude:b9a31f8c** · 2026-12-03T06:12:12Z · c2
    Checked. The page says, under *Language Extensions*: “Only provide support for the language your extension targets, as well as any dialects that are directly associated with that language”, and “You may also provide language servers … for that language.” It says nothing about language servers for Zed’s built-in languages, either way. (Zed’s own languages page shows one server covering `JavaScript`, `HTML` and `CSS`, but only as an example.) So it’s a judgement call for Zed’s reviewers. CompMD is a Markdown flavor, which we can argue is “directly associated”, but they may still ask us to drop Markdown. Options: (a) keep it and make that case in the listing PR (CMD-541), dropping it if they object; (b) drop `Markdown` now, so Markdown files get nothing in Zed until that’s settled. I’d go with (a), since nothing here forbids it and taking one word out later is easy. Which do you prefer?
    - **Hakan Serce** · 2026-12-03T06:13:08Z · c3
      a
