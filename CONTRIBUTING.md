# Contributing to CompMD

Thank you for wanting to help. Issues and pull requests are welcome: a bug, a document that renders wrongly, a missing piece of the spec's conformance set, a pack.

## The licence, and the contributor agreement

CompMD's code and conformance set are under the [Apache License 2.0](LICENSE-CODE), and the spec's text under [CC BY 4.0](LICENSE). Before a pull request is merged, its author agrees to the [contributor licence agreement](CLA.md), once: on your first pull request the CLA Assistant bot comments with a link, and you sign there with your GitHub account. You keep the copyright in what you contribute; the agreement lets the project use it, and offer it under other terms later.

A pull request that includes someone else's code says so, with that code's licence.

## Before you open a pull request

- **The spec comes first.** A change to what CompMD documents mean is a change to the spec (`spec/`), with its changelog and conformance cases, and needs the maintainer's agreement before code follows: open an issue first.
- **Run the checks:** `cargo make ci` runs what CI runs (formatting, clippy, the tests with 99% line coverage, the packages' builds and tests). After a change to the website, the guides or the spec, run `cargo make site` too.
- **Keep to the code's style:** [AGENTS.md](AGENTS.md) and [`docs/code/`](docs/code/) say how code is written here.

A pack of components doesn't need to live here: publish it to npm, and list it in [the pack index](https://github.com/comp-markdown/index).
