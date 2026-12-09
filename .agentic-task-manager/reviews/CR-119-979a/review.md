+++
id = "01a20ef8-c8fc-7225-a763-10e67432979a"
number = 119
title = "Expansion counts work, not only nodes made"
status = "approved"
tasks = ["CMD-279"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T19:11:55Z
updated = 2026-11-24T19:30:21Z
+++

Expansion now counts its work as well as the nodes it makes, as §8.5 says since CMD-270. Five nested `each` loops that make nothing, or a chain of `display=contents` definitions that each invoke the next twice, now end with F034 instead of running for good.

- **`expand/limits.rs` (new):** what expanding may spend. `Used` holds the nodes made and the work done.
  - `made` counts a node and `worked` counts a unit of work; both report the first crossing through `cross`, as F034 at the expansion under way.
  - `expanding` counts each `each`, template slot or invocation as one unit.
  - `iterate` counts each iteration. It replaces the three loops that checked `over_limit` by hand: `each`, `rendered_slot`, and the `{{md.slot}}` template loop, which wasn't counted before.
- **`Options::work`:** defaults to `WORK` = 1,000,000. `Options::after(used)` takes what was spent from both limits.
- **Re-expanding after an edit:** the per-block `State` carries `Used`, so a block that would now cross the work limit is expanded again.
- **Examples (audit S8):** they count toward their document's limits. Each one gets what the examples before it left, and the document gets what all of them left.
- **Tests:** the limit tests move to `tests/expand/limits.rs`:
  - the existing node-limit test, moved;
  - nested empty loops and a doubling chain, both ending with F034;
  - three examples and the document's own `each` crossing a shared limit together.
- **Conformance (as you decided):** a case's `context.json` takes `limits` (`nodes`, `work`), the host's limits, and the README documents it. `expand/work-limit-F034` sets `work: 1000` and expects F034 at the innermost of four nested loops.

To check: 1,000,000 empty iterations take about 27 s in a debug build. The cost is mostly building each iteration's environment (`Env::iteration` copies `md` and the scope). Speeding that up isn't part of this task. The unit tests use a lower limit for that reason.
