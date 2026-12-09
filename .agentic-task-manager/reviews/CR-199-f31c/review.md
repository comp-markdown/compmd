+++
id = "01a21f62-1ffd-7255-8a7c-96c9fcacf31c"
number = 199
title = "The site’s code frame in the preview and the playground"
status = "approved"
tasks = ["CMD-464"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T23:40:54Z
updated = 2026-11-27T23:47:31Z
+++

The site's code frame (`website/src/base.css`) in the preview's and the playground's stylesheets: a bordered, rounded frame, the bar on the desk naming the language and its lines, numbered code on a tint held at about twelve lines, and a `render=both` block's output under its bar, tagged once its code shows.

The first commit took `@compmd/blog`'s plain `pre` look by mistake; the second replaces it with the site's frame.

## Files

- `npm-packages/devtools/preview/public/document.css`: the rules, on the preview's own tokens (its surface, grid and secondary ink are the site's sheet, rule and secondary ink), with the site's desk and accent added.
- `website/public/playground/frame.css`: the same rules, at no specificity and not under the unstyled host, so each host's own code rules win and the unstyled one shows only the renderer's. Corners follow `--compmd-radius-s`.
- `npm-packages/devtools/preview/test/preview.test.ts`: a code block framed, tinted and numbered, light and dark; a `render=both` block drawn. Screenshots in `test/.out/` (`code-*.png`, `both-*.png`).

## To check

- The preview with `cargo make nvim-interactive`, a code block and a `render=both` block.
- The playground's hosts (GitHub-like, fancy, terminal, sketch) combine their own `pre` rules with the frame: not looked at in a browser.
