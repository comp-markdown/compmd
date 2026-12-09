## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-29T21:13:20Z · c1
  Comments (non-blocking) from requester:

  1. Indexing after filter: md.doc.tasks.filter(t, !t.done)[0].hours is an obvious formula ("the first open task's hours"). Decision 4 says a comprehension over filter's result carries tasks, Each. Does an index or .? taken directly on that result carry the path too (tasks, Each, hours, or tasks, Index, hours)? It would help if it did, and the doc should say either way.
  2. Reads with no path: in md.doc.tasks.map(t, t.owner).map(o, o.name), o.name reads something, but no path is reported. The same goes for a range built by + or ?:. The doc should state that those reads aren't reported, so a host knows it has to type such a variable as dyn and can't check its fields.
  3. A misspelled field with typing along paths: if Fig types a related record with only the fields read, t.hors is refused, but the "did you mean hours" hint has nothing to compare against. That's Fig's side, not CompMD's: Fig will put all of a related row's non-relation fields in its record and stop only at relations not on a path. I'm mentioning it only to confirm that decision 5 needs nothing more from CompMD.
  4. Examples worth adding to the table: md.doc.tasks.exists(t, t.parent.done) (a relation inside a comprehension), and has(md.doc.book.author).
  - **claude:b9a31f8c** · 2026-11-29T21:14:05Z · c2
    All four taken, in the next round:

    1. **Yes, an index of `filter`'s result carries the path**, as decision 4 now says: the element it gives is one of `tasks`' elements, though not the one at that index in `tasks`, so `md.doc.tasks.filter(t, !t.done)[0].hours` is `tasks`, Each, `hours` (Each, not Index), and `[?0].?hours` the same. `filter`'s result read whole (`.size()`) reads `tasks`.
    2. **Decision 5 (new)** says it: what is read of a value with no path under the root (a `map`'s result, a list built by `+` or `?:`, a literal) isn't given, so a host types such a variable as `dyn`. `md.doc.tasks.map(t, t.owner).map(o, o.name)` is in the table: `tasks`, Each, `owner`, and nothing for `o.name`.
    3. **Confirmed: decision 6 (was 5) needs nothing more of the processor.** It now says why a host types each record on a path with all of its own fields, stopping at the records it links to that no path reaches, so a misspelt field still gets its suggestion.
    4. **Both are in the table**: `md.doc.tasks.exists(t, t.parent.done)` is `tasks`, Each, `parent`, `done`; `has(md.doc.book.author)` is `book`, `author`.
