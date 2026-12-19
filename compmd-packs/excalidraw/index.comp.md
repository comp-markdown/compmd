---
md:
  import:
    - from: ./dist/excalidraw.js
      names: [excalidraw]
  export:
    pack: "@comp-markdown/excalidraw"
    version: "1.0.0"
    names: [excalidraw]
---

# @comp-markdown/excalidraw

`excalidraw` is a drawing the reader draws in the document, with Excalidraw 0.18.1: a garden plan, a sketch from a meeting, a floor plan. The drawing is a `.excalidraw` file beside the document, which `src` names, and which opens in Excalidraw's own app too. Where the host writes the reader's files, as an editor's preview does, the drawing saves as the reader draws, and the first stroke creates the file; elsewhere, as on a website, the reader sees it as it was saved, and can pan and zoom it. `read-only=true` shows a drawing that is done, even where the host writes. The drawing fills its box, `30rem` tall unless the use gives it another height (`{height=20rem}`), and the box's Expand button shows it over the whole window. A reader without the pack sees the fallback text.

```compmd component=excalidraw signature {height=30rem controls=expand}
keywords: [drawing, whiteboard, sketch, diagram, excalidraw, plan]
doc: |
  A drawing the reader draws in place, kept in the `.excalidraw` file `src` names, which the first stroke creates.
  Where the host doesn't write the reader's files, it shows the drawing as saved. Write its fallback as a line
  saying what the drawing shows.
params:
  src:
    type: file
    write: true
    accept: [.excalidraw, application/vnd.excalidraw+json]
    doc: The drawing's file, beside the document; one not there yet is an empty drawing, until the first stroke.
  read-only:
    type: boolean
    default: false
    doc: Shows the drawing without Excalidraw's tools, and never saves it, even where the host writes.
examples:
  - |
    :: excalidraw[Garden plan: the beds, the shed and the paths] {src=./files/garden-plan.excalidraw}
```
