## docs/formatting.md:56 · round 1 · t1
> 2. **Consecutive component lines.** Does an opener directly inside another opener, or a closer right after a closer,

- [x] **Hakan Serce** · 2026-12-03T06:03:39Z · c1
  let's not get too restricted on things like spaces, leave it to authors.
  - **claude:b9a31f8c** · 2026-12-03T06:04:03Z · c2
    Done: spacing is the writer’s. The formatter adds only §3.3’s blank line, between a block component line and Markdown text (where W108 would apply), and removes none. Component lines in a row, slot lines and runs of blank lines keep what the writer wrote. I dropped the “several blank lines become one” rule in the same spirit. Decision 4 says so, and the old Q2 is gone.

## docs/formatting.md:60 · round 2 · t2
> 3. **Markdown's own whitespace.** Leave it as written (proposed), or also trim trailing spaces on every line and end the

- [x] **Hakan Serce** · 2026-12-03T06:04:20Z · c3
  again, I am not too keen on enforcing this level of control, this takes the joy of authoring if it is too restricting.
  - **claude:b9a31f8c** · 2026-12-03T06:04:52Z · c4
    Agreed, and settled: Markdown’s whitespace is left as written (new decision 8). Taking both comments together, I’d go further. Drop decisions 2, 3 and 5 too (the spaces inside component lines, their indentation, the info string’s spaces) and keep only what changes how a document reads: tables aligned, and §3.3’s blank line where W108 would apply. Then a formatter run never touches how anyone writes a line. Shall I trim it to that, or keep any of 2, 3 or 5?
