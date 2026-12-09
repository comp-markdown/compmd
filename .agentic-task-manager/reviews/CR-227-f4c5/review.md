+++
id = "01a22923-eccb-736d-bd03-795e62e0f4c5"
number = 227
title = "Design: an expression’s read paths"
status = "approved"
tasks = ["CMD-485"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T21:09:09Z
updated = 2026-11-29T21:15:17Z
+++

The design for IN-7, before any code: `Program::paths(root)`, each path an expression reads under a root, through comprehension variables. Six decisions to settle; the table of examples shows what each gives.

To check most: decision 3 (the range isn't a path of its own when its variable is read), decision 4 (only `filter` passes its range's elements on) and decision 5 (`check` unchanged, lazy record types left for a follow-up).
