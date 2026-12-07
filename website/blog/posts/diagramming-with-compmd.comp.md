---
title: "Diagramming with CompMD: Mermaid, wireframes and Graphviz"
date: 2026-12-08
summary: Flowcharts, sequence diagrams, screen sketches and graphs, written as text in a code block, drawn in the page, and still readable in any Markdown viewer.
tags: [packs, diagrams]
---

A diagram is often the quickest way to explain something. A few boxes and a few arrows can say what would otherwise
take a long paragraph, one the reader has to go through several times to follow.

In some fields diagrams are part of the daily work. Software development is a good example: flowcharts, sequence
diagrams and architecture diagrams are an essential part of it, and when there is a frontend, wireframes are another
piece of the puzzle.

There are many diagramming tools around, some free, some commercial. CompMD lets you write diagrams as plain text
inside a Markdown document, with Mermaid, wireframes and Graphviz: you write each in a code block, and the page draws
it. Let's see how each one works, with some examples.

## Flowcharts and sequences, with Mermaid

[Mermaid](https://mermaid.js.org/) is a well established plain text diagramming tool as of this writing. Import
`mermaid`, and every ` ```mermaid ` block in the document is drawn. Here is how a rowing club's boat booking works, as the club's handbook
might explain it:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@0"
      names: [mermaid]
---

```mermaid {alt="Booking a boat: ask the captain; if a boat is free it is booked, otherwise you join the waiting list"}
flowchart LR
  A[Ask the captain] --> B{A boat free?}
  B -- Yes --> C[Booked: pick up the key]
  B -- No --> D[On the waiting list]
  D -. a boat is returned .-> C
```
````

`alt` is what a screen reader reads, and what shows where the diagram can't be drawn.

Mermaid draws sequence diagrams, timelines, Gantt charts and more in the same way. Here is how one mail server hands
an e-mail to another, as SMTP has done since 1982:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@0"
      names: [mermaid]
---

```mermaid {alt="An SMTP exchange: the receiving server greets, the sender says HELO, names the sender and the recipient, sends the message after DATA, and quits; the receiver answers each step with a code"}
---
config:
  sequence:
    mirrorActors: false
---
sequenceDiagram
  participant S as Sending server
  participant R as Receiving server
  R->>S: 220 mail.example.org ready
  S->>R: HELO harbour.example.com
  R->>S: 250 Hello
  S->>R: MAIL FROM:#lt;ana@harbour.example.com#gt;
  R->>S: 250 OK
  S->>R: RCPT TO:#lt;bo@example.org#gt;
  R->>S: 250 OK
  S->>R: DATA
  R->>S: 354 End data with a line holding only "."
  S->>R: The message, then a line with a single "."
  R->>S: 250 OK, queued
  S->>R: QUIT
  R->>S: 221 Bye
```
````

You can do whatever Mermaid can do, fancier diagrams included: a mind map of a project, a git history with its
branches, a quadrant chart that sorts ideas by effort and value:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@0"
      names: [mermaid]
---

```mermaid {alt="A mind map of the club's website: bookings, news and members, each with its parts"}
mindmap
  root((Club website))
    Bookings
      Boats
      Waiting list
    News
      Race results
      Newsletter
    Members
      Sign-up
      Fees
```

```mermaid {alt="A git history: main, a bookings branch with two commits merged back, then a release tag"}
gitGraph
  commit id: "Start"
  commit id: "Home page"
  branch bookings
  checkout bookings
  commit id: "Booking form"
  commit id: "Waiting list"
  checkout main
  commit id: "News"
  merge bookings
  commit id: "Release" tag: "v1.0"
```

```mermaid {alt="A quadrant chart of the club's ideas: online booking is high value and low effort, a club app high value and high effort"}
quadrantChart
  title Ideas for next season
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  quadrant-1 Plan it
  quadrant-2 Do it now
  quadrant-3 Maybe later
  quadrant-4 Skip it
  Online booking: [0.25, 0.85]
  Club app: [0.85, 0.75]
  New logo: [0.3, 0.3]
  Printed calendar: [0.7, 0.2]
```
````

## Screen sketches, with wireframe

A wireframe, a rough visual sketch of a screen, a window or a page, is a great tool for showing what will be built
before getting into building it. CompMD provides wireframes as a pack, its language adopted from
[Wireloom](https://github.com/StardockCorp/Wireloom): `wireframe` draws a sketch from an indented outline, one part per
line. Here is the booking screen the club would like on a phone:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/wireframe@0"
      names: [wireframe]
---

```wireframe {alt="The booking screen on a phone: a boat, a day and a time, and a Book button, with a note that it waits for the captain"}
window "Book a boat" device=phone:
  header:
    text "Saturday's boats" bold
  list:
    item "Blue double" chevron
    item "Red single" chevron
  combo "Time" options="9:00, 11:00, 14:00"
  checkbox "I can cox" 
  button "Book" primary id=book
annotation "Sends the request to the captain" target="book" position=bottom
```
````

A desktop application works the same way. Here is an image editor, with its menus, the options of the tool in use, the
tools down one side, the image in the middle, and its layers on the other side:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/wireframe@0"
      names: [wireframe]
---

```wireframe {alt="An image editor: a menu bar, a bar of the brush's options, the tools on the left, the photo in the middle, and the layers and colours on the right"}
window "harbour.jpg - Image editor":
  menubar:
    menu "File"
    menu "Edit"
    menu "Image"
    menu "Layer"
    menu "Filters"
  row:
    combo "Brush" value="Round, 12 px"
    combo "Opacity" value="80%"
    checkbox "Smooth" checked
    spacer
    button "Undo"
    button "Redo"
  row:
    col 56:
      button "" icon="move"
      button "" icon="brush" primary id=brush
      button "" icon="eraser"
      button "" icon="crop"
      button "" icon="text"
    col fill:
      image label="harbour.jpg, 1600 × 1200" height=260
    col 230:
      section "Layers":
        list:
          item "Boats"
          item "Sky"
          item "Background"
      section "Colour":
        combo "Foreground" value="#1f6f8b"
        combo "Background" value="#ffffff"
  footer:
    text "100% · 1600 × 1200 px" muted
annotation "The brush in use: its options show in the bar above" target="brush" position=left
```
````

Sketches have tabs, toggles, menus, trees, grids and notes on any part; [the language](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/wireframe/LANGUAGE.md)
lists them all.

## Graphs, with Graphviz

Some diagrams are about how things connect, and the layout is the hard part: where each box goes so that the lines
don't cross. That is what [Graphviz](https://graphviz.org/) has done for over thirty years. `graphviz` runs it in the
page, compiled to WebAssembly, and draws every ` ```dot ` block. Here are the harbour's ferry routes:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="The ferry routes: from the harbour to the island and the old town, from the island to the lighthouse, and back"}
graph ferries {
  rankdir=LR
  node [shape=box style=rounded]
  Harbour -- Island [label="20 min"]
  Harbour -- "Old town" [label="10 min"]
  Island -- Lighthouse [label="15 min, summer only" style=dashed]
  "Old town" -- Island [label="25 min"]
}
```
````

You write what connects to what, and Graphviz works out where everything goes.

## Diagrams from your data

A code block is never filled in from the document: what you write is what is drawn. When a diagram should follow the
document's data, write the component as a leaf instead, and build its code in an expression. Here the steps of a
how-to come from the frontmatter, so the diagram changes when the list does:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@0"
      names: [mermaid]
steps: ["Carry the boat down", "Fit the oars", "Push off", "Row out of the harbour"]
---

:: mermaid[Launching: carry the boat down, fit the oars, push off, row out] {code=("graph LR; " + md.doc.steps.map(s, '"' + s + '"').join(" --> "))}
````

The same works for `wireframe` and `graphviz`, whose `code` param takes the text of a block.

## Conclusion

Copy any of the examples above into the [playground](https://compmd.dev/playground/) and change them: the diagram
follows as you type. If a kind of diagram you draw is missing, tell me in the comments below, or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Tomorrow: QR codes, for the pages that end up on paper.

Until next time...

Hakan Serce
