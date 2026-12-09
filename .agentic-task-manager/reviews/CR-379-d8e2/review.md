+++
id = "01a25009-1b28-70d4-9c33-509e9cd5d8e2"
number = 379
title = "A pack's kinds of one component on one card: compmd.cards"
status = "approved"
tasks = ["CMD-624"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T10:25:03Z
updated = 2026-12-07T10:25:34Z
+++

The Components page drew a card per component, so qr-code filled a row with eight. As decided, a pack can now share one component's card with its kinds: `"compmd": { "cards": { "qr-code": ["qr-wifi", …] } }` in `package.json`. A field of the registry companion, not a signature key: spec §7.3's `parent` also means "used only inside", W129 elsewhere.

To check:
- **The companion** (section 2, 6.3, 6.4, 6.7), its JSON Schemas and the changelog entry under Unreleased. What a tool ignores: a name not exported or with a parent, a card named on another card, a component already on a card. `componentSummaries` leaves the kinds out and gives the card `also`, their keywords among its own.
- **The index's builder** (`compmd-index`, committed there as fcc0f95, not yet pushed or pointed to here): `shared-cards.ts` keeps the cards, with a report line for each name left out; `lists.ts` writes `also`.
- **`@compmd/registry`**: `ComponentCard.also`, from an entry (`cardsOf`) or `packs.json` (`cardsOfListed`); the filter searches it.
- **The page**: "Also qr-wifi, …" on the card, each a link to the component on its pack's page.
- **`compmd-pack build`'s check** (`shared-cards.ts` in `@compmd/pack`): tells an author about a name tools would ignore.
- **qr-code 0.2.0**: its `cards`, and the README's release line.
- **docs/pack-index.md**, decision 11 and 17.

Tests: the builder's, the registry's, the pack's, the Components page's (a card with *Also*, found by a kind's name), and qr-code's, all pass.

The spec changed after draft.29 was cut (not pushed): cutting draft.30 too, or cutting draft.29 again with this in it, is a question for the release.
