+++
id = "01a21f7a-e301-7047-86b0-97d036c96616"
number = 203
title = "Design: typed values in CEL, its questions settled"
status = "approved"
tasks = ["CMD-467"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T00:07:56Z
updated = 2026-11-28T00:08:56Z
+++

The design after CR-202, with its three open questions settled in the session:

- Decision 2: `text.captures(pattern)`, a method as the strings extension's are (the examples use it).
- Decision 6: a processor MUST bound each evaluation (F024 past it); 100 000 steps in a note, and a processor MAY bound lower.
- Decision 7: the locale's functions are out of a pure expression.

Also the CR-202 comments: `format` takes widths and zero padding (decision 4, with `1:05` in the example); the `int` gap kept. Status approved, and a Tasks section naming the follow-ups, added to the backlog as CMD-468 to CMD-471.
