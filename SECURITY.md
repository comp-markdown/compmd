# Security

## Supported versions

Only the latest release is supported: a fix goes into the next release, and nothing is backported to an earlier version ([what 1.0 promises](docs/compatibility.md), decision 8).

| Version | Supported |
| --- | --- |
| The latest release | Yes |
| Any earlier release | No |

This covers the npm packages under `@compmd/`, the crates, the VS Code extension, and CompMD's own packs at their latest versions.

## Reporting a vulnerability

Please report it privately, through GitHub's private vulnerability reporting: the repository's **Security** tab, then **Report a vulnerability**. Don't open a public issue for it.

Say what is affected (a package, a crate or a pack, and its version), what an attacker can do, and how to reproduce it. A report is answered on a best-effort basis; once a fix is released, the advisory is published with credit to the reporter, unless they ask otherwise.

What the sandbox keeps from a pack, and what it doesn't, is spec §15.
