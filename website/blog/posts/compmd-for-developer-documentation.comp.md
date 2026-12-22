---
title: "CompMD for developer documentation"
date: 2026-12-22
summary: A README, a design document and a how-to of a small project, with tabs, screen sketches, diagrams and steps, all of it text you can read and review in a pull request.
tags: [packs, documentation]
draft: true
---

Most of the documentation developers write is Markdown, and it lives next to the code. That works well: it is
versioned with the code, and a change to it is reviewed in a pull request like any other change. What Markdown doesn't
have is the rest of what a design document needs: the sketch of a screen, the diagram of who calls whom, the
instructions that differ between macOS and Linux. Those end up as screenshots, or as links to another tool, and nobody
updates them.

With CompMD they stay in the document, as text. In this post we will write the documentation of a small project:
**Tidewatch**, a made-up service that tells a harbour's sailors when the tide is right. We will go through its README, a
design document for a new feature, and a how-to for contributors.

## The README: one command for each reader

A README usually starts with how to install the thing, and that depends on who is reading. `tabs` puts each way in a tab
of its own, and each tab holds an ordinary code block:

````compmd {render=both}
::: tabs
::: tab {label=macOS}
```sh
brew install tidewatch
```
::: /tab
::: tab {label=Linux}
```sh
curl -LO https://tidewatch.example/tidewatch.tar.gz
tar -xzf tidewatch.tar.gz
```
::: /tab
::: tab {label=Docker}
```sh
docker run -p 8080:8080 tidewatch/tidewatch
```
::: /tab
::: /tabs
````

`tabs` is one of the basics that come with CompMD, so there is nothing to import.

## The design document: what we will build

Tidewatch is getting a new feature: reminders. A sailor chooses a tide, and gets a message an hour before it. Let's
start with the screen, since that is what everyone will have an opinion on. The `wireframe` pack draws a sketch from an
indented outline:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/wireframe@1"
      names: [wireframe]
---

```wireframe {alt="The reminder screen on a phone: the next high tides, how long before to be told, and a Remind me button that stays disabled until a tide is chosen"}
window "Remind me" device=phone:
  header:
    text "High tides" bold
  list:
    item "Saturday 06:12, 4.1 m" chevron
    item "Saturday 18:40, 4.3 m" chevron
  combo "Tell me" options="1 hour before, 2 hours before"
  toggle "Every Saturday" off
  button "Remind me" primary id=remind
annotation "Disabled until a tide is chosen" target="remind" position=bottom
```
````

When a reviewer asks for the toggle to go, the change is one line in the diff.

## The design document: how it works

Next, who calls whom. [Mermaid](https://mermaid.js.org/) draws a sequence diagram from a list of messages:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@2"
      names: [mermaid]
---

```mermaid {alt="Setting a reminder: the app asks the API, which reads the tide's time and stores the reminder; later the scheduler finds the reminders that are due and sends each as a push message"}
sequenceDiagram
  participant App
  participant API
  participant DB as Database
  participant S as Scheduler
  App->>API: POST /reminders
  API->>DB: Read the tide's time
  API->>DB: Store the reminder
  API-->>App: 201 Created
  loop Every minute
    S->>DB: Which reminders are due?
    DB-->>S: The due ones
    S-->>App: Push message
  end
```
````

And the parts of the system, with the new one marked:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/mermaid@2"
      names: [mermaid]
---

```mermaid {alt="Tidewatch's parts: the app calls the API, the API and the new scheduler use one database, an importer fills it from the tide tables, and the scheduler sends push messages"}
flowchart LR
  App[Phone app] --> API
  API --> DB[(Database)]
  Tables[Tide tables] --> Importer --> DB
  Scheduler:::new --> DB
  Scheduler --> Push[Push service]
  classDef new stroke-width:3px,stroke-dasharray:5
```
````

GitHub draws ` ```mermaid ` blocks too, so your colleagues see these two diagrams there as well.

## The drawing from the whiteboard

Not every diagram is worth describing in a language. Sometimes you draw a few boxes while you talk, and that drawing is
what everyone remembers. The `excalidraw` pack shows an [Excalidraw](https://excalidraw.com/) drawing, kept in a file
beside the document:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

:: excalidraw[The scheduler wakes every minute, takes the reminders that are due, and marks each one sent only after the push service accepts it.] {src=./compmd-for-developer-documentation/scheduler.excalidraw read-only=true height=22rem}
````

The text in the brackets is what a reader sees where the drawing can't be shown, so write what the drawing says, not
"diagram". Without `read-only=true`, in an editor whose preview writes files, you can draw right in the document, and
the drawing saves as you go.

## The part most readers skip

A good design document says what was rejected, and why. Most readers don't need it, until the day somebody asks.
`foldable` keeps it there, closed:

````compmd {render=both}
::: foldable {summary="What else we considered"}
| | Why not |
|---|---|
| A timer for each reminder | All of them are lost when the service restarts |
| The phone's own alarms | A tide table can change after the alarm is set |
| A queue with delayed messages | One more service to run, for a few hundred reminders a day |
::: /foldable
````

## The how-to: steps

Finally, a how-to for contributors. `steps` takes an ordinary numbered list, and draws it as steps to follow:

````compmd {render=both}
::: steps
1. **Get the code** and its dependencies:

   ```sh
   git clone https://git.example/tidewatch.git
   cd tidewatch
   make setup
   ```

2. **Load a week of tides**, so there is something to be reminded of: `make sample-tides`.
3. **Start it** with `make run`, and open `http://localhost:8080`.
4. **Run the tests** before you open a pull request: `make test`.
::: /steps
````

## What your reviewer sees

A pull request shows the source, and so does a terminal or an editor without CompMD. Everything above was written to be
read there too:

- the tabs are three code blocks, one after the other, each with its label above it;
- the sketch and the diagrams are code blocks whose text says what is in them;
- the drawing is the sentence that describes it;
- the steps are a numbered list, and the foldable part is a table.

So nobody has to install anything to review your document, and when a diagram changes, the diff says what changed. The
exception is the Excalidraw drawing: its file is JSON, and its diff won't tell you much. Keep it for what you wouldn't
want to describe in Mermaid.

## Conclusion

Feel free to copy the examples and try them in the [playground](https://compmd.dev/playground/), or in
[your editor](https://compmd.dev/guides/authors/), next to the code they describe. The post on
[diagramming](https://compmd.dev/blog/diagramming-with-compmd/) has more diagrams, with Graphviz too. And please let me
know if you see any issues or have any feedback, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Until next time...

Hakan Serce
