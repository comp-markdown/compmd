## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-06T04:20:07Z · c1
  you don't have any classic jq examples there. Just have one input from a fee API, or a deep object defined in the input, and use jqs classic dot and [] to go find the deeper value, something like: .data[].result.author.name  for instance
  - **claude:b9a31f8c** · 2026-12-06T04:20:39Z · c2
    Added as the demo’s first example (dbe387b), “A path into nested data”: the input is shaped as a search API answers, `{data: [{result: {title, author: {name, born}}}, …], page}`, and `.data[].result.author.name` (with `raw`) gives each author’s name. The response is in the frontmatter rather than fetched from a live API, so the demo and its browser test never depend on a service being up; `input=(md.data.x)` from a URL works the same. The test page checks its output in Chrome and WebKit.
