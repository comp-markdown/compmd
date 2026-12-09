+++
id = "01a24375-a1b7-756f-964b-4280cc02cd9f"
number = 317
title = "Open VSX: the namespace granted, and trusted publishing"
status = "approved"
tasks = ["CMD-545"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-04T23:48:32Z
updated = 2026-12-04T23:51:52Z
+++

Open VSX: the namespace and trusted publishing.

- Eclipse granted the namespace `comp-markdown` ([EclipseFdn/open-vsx.org#16725](https://github.com/EclipseFdn/open-vsx.org/issues/16725)), and `comp-markdown.compmd` 0.1.0 is listed, its six platforms, `verified`.
- `.github/workflows/release-vscode.yml`: the `open-vsx` job publishes by Open VSX's trusted publishing, `id-token: write` and `ovsx publish --trusted-publishing` (ovsx 1.4.0 has it beside `--packagePath`), with no `OVSX_PAT`. The maintainer registered the trusted publisher: `comp-markdown/compmd`, `release-vscode.yml`, environment `open-vsx`.
- The extension's README (*Publishing*), `docs/releases.md` decision 11 and the workflow's header say both stores publish by trusted publishing.

The dry run (run 47449437669) passed; it publishes nothing, so the first `vscode-v*` release is the first trusted publish to Open VSX. Once it has published, the maintainer deletes the `open-vsx` environment's `OVSX_TOKEN` and revokes the token.
