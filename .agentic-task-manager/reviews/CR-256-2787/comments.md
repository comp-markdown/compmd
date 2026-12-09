## README.md:23-24 · round 1 · t1
> | [compmd-registry-v1.md](spec/compmd-registry-v1.md) | *CompMD packs on a registry*, the spec's companion for pack authors and hosts: what a pack on npm must be, how a host reads one, library packs |
> | [compmd-index-v1.md](spec/compmd-index-v1.md) | *The CompMD pack index*, the companion for tools that list packs and whoever runs an index: its files, an entry for each version, and what a client does with them; its JSON Schemas in [schemas/index-v1/](spec/schemas/index-v1/) |

- [x] **Hakan Serce** · 2026-12-01T07:04:14Z · c1
  Do we need a separate index spec? why not have one companion defining both? Is there any usecase where one would be applicable and the other would not. Can you give me some realistic usecases for separate specs?
  - **claude:b9a31f8c** · 2026-12-01T07:04:43Z · c2
    Honestly, the case for two is weak. Here are the cases where one applies without the other:

    1. **A host that fetches packs and never lists them:** a company's internal docs site on a private registry, or a Tauri app. It needs the registry companion (what a pack is, integrity, who fetches, library packs) and never reads an index.
    2. **A pack author who doesn't list their pack:** they follow the registry rules; the index format means nothing to them.
    3. **A tool that only reads an index:** an editor suggesting packs, a "find a component" page. It needs the index format and only touches the registry companion through what an import looks like.
    4. **Another organization running its own index**, a company's internal one say: the index format, and the registry rules its builder applies.

    None of these needs a *separate document*, though. Each is a reader skipping a section, as a host with no library packs already skips section 5. And the two are coupled:
    - the `compmd` fields the index reads (`category`, `demo`, `preview`) are already in the registry companion;
    - an index builder applies the registry companion's rules (integrity, size cap);
    - a client fetches a listed pack from a registry exactly as that companion says.

    Two documents also cost us two headers, two version lines, and the spec-revision tool, the site's spec page and the link checker generalized for more than one companion, which this round did.

    **My recommendation: one companion.** *CompMD packs on a registry* gets a section 6, *The pack index*, holding what `compmd-index-v1.md` has now (files, lists, entry, a version's files, withdrawal, running an index, what a client does), with the JSON Schemas staying in `spec/schemas/index-v1/`. Its intro would say it's for pack authors, hosts that fetch packs, and tools that list them. I'd then revert the multi-companion changes to the tools and the site, since nothing would need them (YAGNI).

    Shall I merge it so?
    - **Hakan Serce** · 2026-12-01T07:05:45Z · c3
      merge them
      - **claude:b9a31f8c** · 2026-12-01T07:07:54Z · c4
        Merged, round 2. The index is now section 6 of CompMD packs on a registry (6.1 Terms to 6.8 What a client does), its intro saying who reads what and which sections each may skip, and a pack index in its conventions. spec/compmd-index-v1.md is gone; the schemas stay in spec/schemas/index-v1/, pointing at section 6. The multi-companion changes to the spec-revision tool, the site’s spec page and the link checker are reverted. The changelog entry, the README, AGENTS.md, the design (decision 3, I2) and the index repository’s links follow.
