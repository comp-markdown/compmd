+++
id = "01a20f7a-1bc0-72f6-9d60-3309752828e2"
number = 123
title = "A permissive frame gets only its own pack code"
status = "approved"
tasks = ["CMD-272"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T21:33:10Z
updated = 2026-11-24T22:20:31Z
+++

A permissive frame now runs only its own pack's code (audit S2), and a component's trust is kept by its entry (B7).

**The threat.** The host runtime gave every frame `codeFor(code, level)`: every component at or below its level. So a document using permissive packs A and B loaded B's module in A's frame, where it ran with A's network and `host`, against spec §15.

**The fix:**
- **The processor:** `HostComponent` gets `pack`, the pack a component comes from; it is absent for a document's own. It is needed because a component fenced in a pack's document has neither `module` nor `place`, so nothing else names its pack. It is set in `Resolved::host_components`, where the trust is found. The JSON has it, and `@compmd/processor`'s type has it too.
- **The sandbox:**
  - `ComponentCode` carries `pack`, copied by `withIdentity`, which is `withPrint` renamed, since it copies the pack, print and example.
  - `codeFor(components, level, pack)` sends a permissive frame its own pack's permissive code and all strict code. Another pack's permissive component comes by name only.
  - In a permissive frame, `Mounts` shows such a component as `not-here` instead of leaving it `missing`. The message says a permissive frame runs only its own pack's code.
- **B7:** trust is kept by `entryOf` (name, with the example's number), as code already is. So a document's `chart` and an example's each get their own frame trust. `print` stays by name: the renderer asks it by name, without the example, and a fallback printed in error is only on paper. Keying it by entry would change `@compmd/render`'s API for no security gain.
- **The schema:** `pack`, and `example`, which components already sent and the schema was missing, are on every `code` component.

**Tests:**
- Unit tests: `codeFor` with two packs; `Mounts` shows another pack's code-less component as not-here; the schema takes `pack` and `example`; the processor's host-component JSON includes `pack`.
- `test/packs-apart.test.ts`, in Chrome and WebKit:
  - two permissive packs whose modules record, as they load, which frame they ran in: each frame saw only its own, and B's use in A's slot is `not-here`;
  - a permissive example `chart` and a strict document `chart` listed after it: only the example's reaches its origin.

**To check:** `SANDBOX_VERSION` stays 3 here. `pack` is an optional field: a frame from an older deploy ignores it and shows another pack's component as `missing`, which is still its fallback. CMD-273's request ids are the breaking change, and they bump the version to 4, as the protocol doc says.
