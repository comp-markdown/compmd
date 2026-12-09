+++
id = "01a21f6b-2223-7483-9816-e187a283de28"
number = 200
title = "The hosting check covers a host’s registry/ proxy"
status = "approved"
tasks = ["CMD-465"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T23:50:44Z
updated = 2026-11-28T00:01:35Z
+++

The hosting check covers a host's `registry/` proxy, as the page reaches it; the proxy's own rules stay with each proxy's tests.

## Design

`docs/hosting.md`, decision 11: given a pack its registries have, the check asks `registry/` for it. What the proxy sends the registry, and that it never fetches a tarball from another origin, the page can't see: those are each proxy's own.

## Changes

- `npm-packages/sandbox/src/check/check.ts`: `registry: { pack }`; the pack's metadata comes from `registry/`, every tarball's URL (a path or a URL) under the proxy's base, and a tarball through it. Without it, the proxy is in the report's new `skipped`.
- `npm-packages/sandbox/test/`: `good/` serves a proxy that keeps the rules, `unrewritten/` one that leaves the registry's tarball URL (on a `.invalid` host, so nothing reaches the network), and the other hosts none.
- `crates/host/src/registry/proxy/tests.rs`: a tarball its metadata puts on another origin is never fetched (502, only the metadata asked).
- `npm-packages/sandbox/README.md`: the option, the report's `skipped`, and the 0.12.0 entry.

## To check

- Is `skipped` the right place for a proxy the adapter names no pack for, rather than a pass or a failure?
