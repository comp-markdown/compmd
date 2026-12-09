+++
id = "01a25002-3394-71f0-94dc-9078b2c29ef2"
number = 378
title = "serde_json 1.0.157, for two RustSec advisories"
status = "approved"
tasks = ["CMD-623"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T10:17:31Z
updated = 2026-12-07T10:17:43Z
+++

`cargo make ci` failed at cargo-deny on two new advisories against serde_json 1.0.154, RUSTSEC-2026-0649 and RUSTSEC-2026-0650. `cargo update -p serde_json` takes it to 1.0.157; only `Cargo.lock` changes, and `cargo deny check` passes.
