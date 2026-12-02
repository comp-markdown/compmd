# Contributing to CompMD

Thank you for wanting to help. Issues and pull requests are welcome: a bug, a document that renders wrongly, a missing piece of the spec's conformance set, a pack.

## The licence, and signing off

CompMD's code and conformance set are under the [Apache License 2.0](LICENSE-CODE), and the spec's text under [CC BY 4.0](LICENSE). What you contribute comes in under the same terms, and you keep its copyright.

Each commit of a pull request is signed off, with the [Developer Certificate of Origin](https://developercertificate.org/) (version 1.1): a line at the end of its message that says you wrote it, or otherwise have the right to submit it under the project's licence, and that it may be kept and redistributed with your sign-off.

```text
Signed-off-by: Ada Lovelace <ada@example.com>
```

`git commit -s` writes it for you, from your Git `user.name` and `user.email`: use your real name, and an email you use. The DCO check on the pull request says which commits miss it; `git commit --amend --signoff` signs the last one, and `git rebase --signoff main` every one on your branch. There is nothing else to sign.

A pull request that includes someone else's code says so, with that code's licence.

## Before you open a pull request

- **The spec comes first.** A change to what CompMD documents mean is a change to the spec (`spec/`), with its changelog and conformance cases, and needs the maintainer's agreement before code follows: open an issue first.
- **Run the checks:** `cargo make ci` runs what CI runs (formatting, clippy, the tests with 99% line coverage, the packages' builds and tests). After a change to the website, the guides or the spec, run `cargo make site` too.
- **Keep to the code's style:** [AGENTS.md](AGENTS.md) and [`docs/code/`](docs/code/) say how code is written here.

A pack of components doesn't need to live here: publish it to npm, and list it in [the pack index](https://github.com/comp-markdown/index).
