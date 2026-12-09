## docs/language-server.md:28 · round 1 · t1
>    | **registry packs** | any pack an import names, from npm or a private registry | fetched by the configuration's `registries`, checked and cached (decision 6) | only when the configuration names a registry for its scope |

- [x] **Hakan Serce** · 2026-11-25T16:53:55Z · c1
  We should make the comp-markdown packs available for autocompletion and auto-import without any additonal manual configuration.
  - **claude:89a77ee9** · 2026-11-25T16:54:39Z · c2
    Agreed for completion: decision 7 already makes `@comp-markdown` a suggested scope by default, so its packs are offered and auto-imported with no configuration.

    What still needs configuration is **loading** an imported pack. With no `registries` and the pack not installed, the import is F026, because the editor shows what the site will render (decision 4). Three ways to remove that step:

    - **A. The editor alone resolves `@comp-markdown` from npm by default.** Completion, hover and the pack's own diagnostics work at once. When the document's configuration couldn't load the pack, the import gets a **warning**, not an error: "your site can't load `@comp-markdown/mermaid`: install it, or add a registry". It comes with quick fixes that add the dependency to `package.json`, or the registry to `compmd.config.json`. The editor and the site differ, but the warning says how.
    - **B. Every host's default configuration names npm for `@comp-markdown`.** The editor and every site agree with no configuration at all. But a registry needs someone to fetch: the default `fetch: "host"` needs a proxy, which a static site doesn't have; `"direct"` lets npm see readers' addresses, which spec §6.4 allows only as a host's stated choice. So this is a change to the spec and to every host's defaults.
    - **C. Auto-import also adds the dependency.** The code action adds the import and the pack to `package.json`'s dependencies, as text. The writer's next install brings it. One step remains (running the install), but nothing to configure.

    **Proposed: A, together with C's edit offered as the warning's first quick fix.** It needs no change to the spec or to hosts, the editor works at once, and the step the site needs is one click. B is the only fully zero-configuration option for sites too, but it is a spec decision of its own; I can write it up separately if you want it.
    - **Hakan Serce** · 2026-11-25T16:56:08Z · c5
      A + C as proposed, good.
      - **claude:89a77ee9** · 2026-11-25T16:56:30Z · c6
        Written in (decision 4 has the exception; the registry row, decision 7, the quick fixes and Q4 follow it). `@comp-markdown` resolves from npm by default in the editor. When the site can't load such a pack, the import is a warning whose first fix adds it to `package.json`'s `dependencies`, and auto-import adds that in the same edit. The server runs no package manager.
      - **claude:89a77ee9** · 2026-11-25T16:56:42Z · c7
        Correction: round 3 missed decision 4's paragraph, which an edit failed to apply. Round 4 has it.

## docs/language-server.md:30 · round 1 · t2
>    One Rust crate reads the first four: the configuration, folder packs, installed packs and their integrity. It is `compmd-project`, beside `compmd-host`, so the server, a command line and `tauri-plugin-compmd` read a project as `@compmd/vite` does, with the same fixtures checking both. `@compmd/vite` keeps its TypeScript for now; using the crate as WebAssembly instead is its own question (Q3).

- [x] **Hakan Serce** · 2026-11-25T16:54:53Z · c3
  why not abstract all of the above the same way? sure there can be different implementations, but same abstraction should work
  - **claude:89a77ee9** · 2026-11-25T16:55:30Z · c4
    Agreed: the processor already has that abstraction, `compmd::host::Packs` (and `Files` for a document's own files), which `compmd-host`'s `HostPacks` implements. Decision 5 now has one implementation of `Packs` for each source (`FolderPacks`, `InstalledPacks`, `RegistryPacks`, the existing `HostPacks`), composed by a `ChainedPacks` in the configuration's order. The known packs are one more method on the same trait (`known()`, empty by default), not a second abstraction. A new source is one more implementation (0a89931).

## docs/language-server.md:182 · round 4 · t3
> **Q2. A project's own suggested scopes.** Should `compmd.config.json` take an `editor` key (`{ "editor": { "suggest": ["@acme"] } }`) so everyone who opens the project is offered its scopes? *Proposed:* yes, beside the writer's settings, which add to it. It changes `@compmd/vite`'s schema, which ignores the key.

- [x] **Hakan Serce** · 2026-11-25T17:04:45Z · c8
  explain this more
  - **claude:89a77ee9** · 2026-11-25T17:05:07Z · c9
    Expanded: the problem (a team's own scopes, which a new writer otherwise sets up by hand in each editor), the proposed `editor.suggest` key with an example, how the project's, CompMD's and the writer's scopes combine, what it doesn't change (diagnostics, what the site loads), where a scope's packs come from (its registry, never a token in the configuration), what it costs, and the alternatives (a file of the editor's own, or each editor's project settings).

## docs/language-server.md:194 · round 5 · t4
> **Q4. Installing a pack from the editor.** *Settled in the review (with decision 4):* the server never runs a package manager, which would run scripts from `package.json`. Auto-import adds the pack to `package.json`'s `dependencies` as text, and a quick fix adds the registry to `compmd.config.json` where that is the writer's intent; the install is the writer's.

- [x] **Hakan Serce** · 2026-11-25T17:08:30Z · c10
  maybe default behavior is runtime pack dependency, and asked if they want it in compmd.config.json, and we can even confirm with the user and run compmd-vite to install it?
  - **claude:89a77ee9** · 2026-11-25T17:08:58Z · c11
    Good idea. Here is how it would work, with two points to settle.

    **The flow**, when auto-import picks a pack the site can't load yet:

    1. **Default: a runtime dependency.** The import is added. The editor already resolves the pack (decision 4), and the server asks the writer at once (`window/showMessageRequest`): *Your site loads packs from npm at runtime only if `compmd.config.json` names it. Add npm for `@comp-markdown`?* with **Add** / **Install instead** / **Not now**.
    2. **Add:** the server edits `compmd.config.json` (`workspace/applyEdit`, so it shows and can be undone), adding `registries["@comp-markdown"]`. Every host with that configuration then fetches the pack at runtime, checked against its integrity. The warning disappears.
    3. **Install instead:** after a confirmation that names the exact command, the server runs the project's package manager to install the pack as a dependency, in the root, with progress shown (`window/workDoneProgress`). The package manager comes from the lock file: `pnpm add`, `npm install` or `yarn add`. Then the pack is an installed pack (bundled, no registry at runtime).
    4. **Not now:** the warning stays, with both as quick fixes for later.

    **Point 1: the `fetch` the added registry gets.** A registry needs someone to fetch it: `"host"` (the default) needs the site's proxy, which `@compmd/vite`'s dev and preview servers are, but a static deployment has none. `"direct"` works anywhere, but npm then sees readers' addresses, which spec §15 allows only as the host's stated choice. *Proposed:* the dialog says which it adds: `"host"` when the project has a server (it uses `@compmd/vite` and serves, or already proxies), else `"direct"`, with the privacy line in the message, so it is the writer's choice and stated.

    **Point 2: running a package manager.** It runs code: `npm install` runs the lifecycle scripts of the pack and its dependencies. *Proposed:* only after the confirmation that names the command, and with scripts off (`--ignore-scripts`). A CompMD pack needs none: it ships built modules ([packs from a registry](packs-from-a-registry.md), R6), and its npm `dependencies` are never installed. The command runs in the root folder, never elsewhere. About "compmd-vite": there is no such command today. Did you mean a CompMD command of its own (say `compmd add @comp-markdown/mermaid`) that adds the dependency, its registry or both, which the editor and a writer on the command line would share? That would make the editor's install the same step as the command line's. If so, I'd propose it in `@compmd/vite` as a bin (`compmd-vite add …`), with the server running it.

    If this is what you meant, I'll rewrite Q4 and decision 4 to it.
    - **Hakan Serce** · 2026-11-25T17:55:32Z · c24
      Just 1 & 2 an a warning would be fine for now.
      - **claude:89a77ee9** · 2026-11-25T17:58:31Z · c25
        Done in aa32efe. Q4 is now settled as: a runtime dependency by default; the server asks to add the registry to `compmd.config.json` (Add / Not now); with Not now the import keeps the warning, with adding the registry as its quick fix. Nothing is installed and no package manager runs. I dropped the `package.json` text edit too, from decision 4, decision 7, the quick fixes and Q2, since installing is left out for now. For the registry’s `fetch` I kept my proposal from c11, point 1: `"host"` when the project has a server to proxy it, else `"direct"`, with the question saying which (and that npm then sees readers’ addresses). Say if you want a different default there.

## docs/language-server.md:180 · round 4 · t5
> **Q1. The crate for reading a project.** A new `compmd-project`, or part of `compmd-host`? *Proposed:* a crate of its own. `compmd-host` reads a built bundle and serves it; reading a project's sources (its configuration, `node_modules`, a lock file) is what a build and an editor do, not a host.

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c12
  compmd-project is fine
  - **claude:89a77ee9** · 2026-11-25T17:11:35Z · c18
    Settled: Q1 says `compmd-project` (65074be).

## docs/language-server.md:182 · round 5 · t6
> **Q2. A project's own suggested scopes.** Should a project be able to name, for everyone who opens it, the scopes whose packs completion and auto-import offer?

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c13
  yes
  - **claude:89a77ee9** · 2026-11-25T17:11:35Z · c19
    Settled: Q2 is marked agreed, and decision 7 says the offered scopes are CompMD's, then the project's `editor.suggest`, then the writer's; task 1 reads the key.

## docs/language-server.md:192 · round 5 · t7
> **Q3. `@compmd/vite` on `compmd-project`.** Should the Vite plugin read projects through the Rust crate as WebAssembly, as `@compmd/registry` will (H1)? *Proposed:* later, as its own task; until then both are checked against the same fixtures.

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c14
  now
  - **claude:89a77ee9** · 2026-11-25T17:11:36Z · c20
    Now: Q3 says how. `compmd-project` reads files through a trait of its own, `std::fs` natively and Node's `fs` passed in as WebAssembly. `@compmd/vite` keeps its API with the crate behind it, and its own TypeScript for projects goes. It is task 2, right after the crate; decision 5 says one implementation reads projects everywhere.

## docs/language-server.md:196 · round 5 · t8
> **Q5. W104 for a document's own components.** The component reader (decision 11) could give the processor W104 for a document's own `./Chart.jsx`, not only for listed packs. *Proposed:* yes, as a later task: the processor gains an optional analysis input, and every host can give it.

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c15
  now
  - **claude:89a77ee9** · 2026-11-25T17:11:36Z · c21
    Now: Q5 says how. The reader is a crate of its own, `compmd-components` (on `oxc`). The processor gains an optional input of a component's props, and checks it (W104) for a document's own components, natively and in the WebAssembly package, so the Developer Tools and the Playground report it too. `@compmd/vite`'s analysis moves to the same reader. It is task 3, before the code actions that generate a signature with it.

## docs/language-server.md:198 · round 5 · t9
> **Q6. An unknown component's token.** *Proposed:* `component-name` with a modifier `unknown`, which themes can colour, beside the diagnostic.

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c16
  why not something like myComponent, if the user is going to edit later.
  - **claude:89a77ee9** · 2026-11-25T17:11:37Z · c22
    Two different names here, so I split them. Q6 is the *colour* of a name that stands for no component, a typo such as `:: catd[…]` (F002): semantic tokens give it `component-name` with an `unknown` modifier. The question I think you meant is the name a *new* component gets when a refactoring makes one; that is now Q8, as you suggest: `myComponent` (`myComponent2` when taken). The server then starts a rename on it at once, so the writer types the real name straight away and every use follows. An extracted file takes it too: `myComponent.comp.md`, `MyComponent.jsx`. Spec names allow camelCase (§2: `ALPHA *( ALPHA / DIGIT / "-" / "_" )`).

## docs/language-server.md:200 · round 5 · t10
> **Q7. "Common" frontmatter keys.** *Proposed:* the keys the spec's examples and the Author's Guide use for posts and notes (`title`, `description`, `date`, `tags`, `md.lang`), offered, never added unasked.

- [x] **Hakan Serce** · 2026-11-25T17:10:16Z · c17
  good
  - **claude:89a77ee9** · 2026-11-25T17:11:37Z · c23
    Settled: Q7 is marked agreed as proposed.
