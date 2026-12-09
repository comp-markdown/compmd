+++
id = "01a20fff-b113-7790-bca2-e41fad5d0c81"
number = 128
title = "Components the host implements reach it, at the trusted level only"
status = "approved"
tasks = ["CMD-405"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-24T23:59:04Z
updated = 2026-11-25T00:07:17Z
+++

A component the host implements (a signature fence alone in an ambient pack, spec §7.1) now reaches the host: the processor lists it, and the sandbox mounts it from `trusted`, at the trusted level only ([decision 11](docs/running-components-in-the-sandbox.md)).

- **Spec §7.1**: such a component's code is the host's own, so it runs only when the configuration makes its pack trusted; at another level its uses render their fallbacks. Its entry under Unreleased in the changelog. The expanded tree doesn't change, so no conformance case.
- **Processor** (`resolve.rs`): `HostComponent::language` is `Option<Language>`, `None` (and absent in JSON) for a component the host implements, whose `code` is empty. `host_components` lists those the document reaches, with their pack and its trust; `@compmd/core`'s are skipped. Breaking for Rust code (noted on the task for the 0.11.0 notes).
- **WebAssembly package**: `HostComponent.language` is optional, documented.
- **Sandbox**: the host runtime gives such a component below the trusted level its name and level, no code; `Mounts` shows each use's fallback with `not-here` (in the host's page and in a strict frame), so the host's code never goes into a frame. A trusted one with no mount was already shown as `missing` by the renderer: now tested.
- **READMEs**: the processor's `host_components`, the sandbox's `trusted`.

Tests: a processor test (listed, with trust and pack, no language; core's and unused ones not), a `Mounts` unit test, and three browser tests in Chrome and WebKit (`test/host-implemented.test.ts`). `cargo make ci` and `cargo make site` are green.
