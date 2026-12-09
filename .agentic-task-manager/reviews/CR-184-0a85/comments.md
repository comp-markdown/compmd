## docs/language-server.md:239 · round 1 · t1
> **Q10. A reference label with no definition.** In CommonMark, `[text][label]` with no `[label]: …` isn't a link at all: it is text, so the parse tree has no node for it, and the server would have to read the text to find it, against decision 9. *Proposed:* the processor lists them: the parse keeps, for each `[text][label]`, `[label][]` and `[label]` whose label no definition has, its range and label (`compmd::Processor::unresolved_references()`), as markdown-rs sees them, and the server warns on those. *Alternative:* no warning for a missing label, only for files, headings and passages.

- [x] **Hakan Serce** · 2026-11-27T07:46:17Z · c1
  isn't the format [text](link) ?
  - **claude:89a77ee9** · 2026-11-27T07:47:03Z · c2
    That is the inline link. Q10 is about CommonMark's other form, the reference link: `[the tide tables][tides]` in the text, with the target written once elsewhere, `[tides]: ./tides.md`. Without that definition, `[the tide tables][tides]` is plain text, so the parse tree has no link to warn on. Q10 now opens with that example.
