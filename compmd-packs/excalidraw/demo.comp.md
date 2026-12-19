---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

Each example of `excalidraw` shows its source, then what it draws.

# A drawing the reader draws

An `excalidraw` leaf shows the drawing its `src` names, a `.excalidraw` file beside the document. Where the host writes the reader's files, as an editor's preview does, Excalidraw's tools are there, and the drawing saves as the reader draws; elsewhere it shows as it was saved. Write the fallback as a line saying what the drawing shows: a reader without the pack reads it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

:: excalidraw[Garden plan: the beds, the shed and the path] {src=./files/garden-plan.excalidraw}
````

# A new drawing

A file that isn't there yet is an empty drawing: the first stroke creates it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

:: excalidraw[Next year's plan, still to draw] {src=./files/next-year.excalidraw height=20rem}
````

# A drawing that is done

`read-only=true` shows the drawing without Excalidraw's tools, and never saves it, even where the host writes. The reader can still pan and zoom it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

:: excalidraw[The plan we agreed on, 3 December] {src=./files/garden-plan.excalidraw read-only=true}
````
