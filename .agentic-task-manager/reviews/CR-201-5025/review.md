+++
id = "01a21f6b-9b3c-7061-b7f5-d497fbf35025"
number = 201
title = "Registry companion: what a registry still learns, and what any registry pack can do"
status = "approved"
tasks = ["CMD-466"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T23:51:15Z
updated = 2026-11-28T00:01:01Z
+++

Two points for the registry companion, from IN-5, worded as proposed in the session.

- **§4 *Who fetches*:** a third bullet. npm publishes each version's download count, so even when the host fetches, a pack's publisher can tell a version was fetched somewhere, once per host or cache. A host that wants to tell less MAY accept from a registry only imports pinned to an exact version with its `integrity`.
- **§3, its end:** any published pack a document imports runs at its configured trust, strict by default, so it can do what a sandbox can't stop (a frame WebKit can't stop), not only the packs the host chose. A host that doesn't want that MAY allow only the packs its configuration lists (§6.4's own words; the configuration's key, `imports: listed`, isn't the spec's).
- `spec/CHANGELOG.md`: the entry, under a new `### Unreleased`.

## To check

- The wording of both.
- Before the push, the revision is cut (`cargo make spec-revision`, `1.0-draft.22`): `spec-check` fails while `### Unreleased` has entries.
