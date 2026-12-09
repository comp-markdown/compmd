+++
id = "01a2540c-6d78-71ce-98c1-08f6643bae6b"
number = 401
title = "Releases nobody forgets: release tasks for every artifact, release-status, the gate"
status = "approved"
tasks = ["CMD-640"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T05:07:10Z
updated = 2026-12-08T05:07:39Z
+++

The three points decided on 2026-12-08, so no release is forgotten:

1. **A release task for every artifact:**
   - RELEASING.md's *The release task* and AGENTS.md: a task that changes what CompMD, the grammars or the VS Code extension ships creates its release task, or joins the open one.
   - Applied at once: CMD-642 *Release: CompMD 0.18.0* and CMD-643 *Release: the VS Code extension 0.1.3*.
2. **`cargo make release-status`** (`tools/packs/release-status.ts`):
   - For each tagged artifact, the commits since its last tag that touch what it ships.
   - For the packs, the versions npm doesn't have.
   - Run on the repository now, it lists 13 CompMD commits since v0.17.0, nothing for the grammars or the extension, and the five 0.1.1 packs.
3. **`release-packs`' gate** (`tools/packs/released-compmd.ts`):
   - Each pack to release is built, then checked by the latest `@compmd/pack` on npm (installed in a temporary folder) and by this repository's.
   - A problem only the released one finds refuses the release, in a dry run too.
   - Tried on guitar-tab and chord: guitar-tab is refused (`F037 \`file\` isn't a type`, from CompMD 0.17.0), chord passes. So CMD-641 now depends on CMD-642.

Tests for the gate's logic and the report (`cargo make scripts`, 112 passing); docs/releases.md has decision 12.
