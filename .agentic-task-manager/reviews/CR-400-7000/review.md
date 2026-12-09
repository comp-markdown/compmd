+++
id = "01a253f5-18cf-7331-912d-af79091e7000"
number = 400
title = "Every pack has a picture: the five pictures, the build warning, the index gate"
status = "approved"
tasks = ["CMD-639"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T04:41:41Z
updated = 2026-12-08T04:54:11Z
+++

Every pack in the index has a picture, and the index lists no pack without one.

- **The five packs:** jq, chord, chord-sheet, music-abc and guitar-tab get a `preview.png` (960×540, from `take-previews.ts`), `compmd.preview` and the file in `files`. Each is at 0.1.1, with a line in its README, and `versions.json` matches.
- **The build's warning:** `compmd-pack build`, `test` and `dev` warn when a pack names no picture (`missingPreview` in `showcase.ts`, first in `packWarnings`, library packs too), with tests and a README line.
- **The design:** [decision 11](docs/pack-index.md) says a pack without an appropriate picture isn't eligible, and the maintainer's check judges *appropriate*.
- **The index's gate:** this is in the `compmd-index` submodule, commit `d4399a5`, not pushed and not in this range.
  - A version without a valid picture gets no entry, so a listing pull request fails.
  - The build on `main` fails while `packs.json` lists a pack without one (`pictureless-packs.ts`).

Check the pictures: `compmd-packs/<pack>/preview.png`. The index's commit is pushed after the five 0.1.1 versions are on npm, or its build fails on them.
