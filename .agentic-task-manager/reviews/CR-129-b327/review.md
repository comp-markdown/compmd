+++
id = "01a21029-6cfc-7468-b17b-80044479b327"
number = 129
title = "The crates script refuses unknown arguments and an unclear crates.io answer"
status = "approved"
tasks = ["CMD-301"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T00:44:40Z
updated = 2026-11-25T00:45:30Z
+++

Audit S26 and the crates.io probe of B25, in `.github/scripts/publish-crates.sh` (1eb1a87, this range).

- **Arguments:** only no argument publishes; exactly `--dry-run` is the dry run; anything else (a mistyped flag, an extra argument) prints the usage and exits 2 before anything runs.
- **The crates.io probe** (`published`): 200 is published, 404 is not; any other status, or none, stops the release with an error, instead of counting as "not published".
- **RELEASING.md** says both.

Also in **57b623b**, outside this range (CMD-302 and CMD-303 commits sit between): `tools/linux-ci/Dockerfile` installs `jq`, which the runner image has and the script reads versions with, so `cargo make linux` can run it.

Left out, with the maintainer: point 3, a dry run that builds the packages; it is CMD-406, since cargo can't verify a crate against unpublished versions from another workspace.

Checked: `--dryrun` and `--dry-run extra` refused (exit 2) on macOS and in `cargo make linux`; `--dry-run` probes crates.io and publishes nothing, on both. `cargo make ci` green.
