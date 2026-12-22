# An MCP app that writes and renders CompMD in a chat

**Status: approved (2026-12-22, CMD-821, CR-586), not built.** Decision 3 depends on a trial in both products, the first step; where the server runs and who answers for the listing (Q3, Q4) are decided after it. An app for Claude and ChatGPT: a reader asks for a document, the model writes it in CompMD with components that exist, and the chat shows it rendered. Its rendering was tried in a local stand-in for a chat, not in Claude or ChatGPT.

## Decisions

1. **One MCP server with four tools:** `compmd_guide`, `find_components`, `check_document` and `render_document` (*The tools*).
2. **The server processes the document; the view only draws.** A chat's policy, as the specification writes it, doesn't let the view compile WebAssembly, so CompMD's processor can't run there.
3. **Components run in strict frames written into the view (`srcdoc`), not loaded from an address.** Claude blocks every framed address for a connector with a Community listing. A written-in frame has no address, and it drew the test case in Chrome and WebKit. It needs a small change to `@compmd/sandbox` (*What it needs from CompMD*).
4. **The view draws in host mode,** so the page has its content's height, which the view reports to the chat. In frame mode the page scrolls inside its frame and its height isn't known. The view catches clicks on links and asks the chat to open them.
5. **The model brings the data, and the document keeps it.** The server fetches nothing a document names. The document is a snapshot that still reads the same later.
6. **Only CompMD's own packs, all strict,** at the versions the server ships. No permissive pack, no pack from a registry, no component code in the document.
7. **No sign-in, and nothing kept:** documents and data are held in memory for the call, and never logged.
8. **Claude first, as a custom connector,** then a listing in each product once people have used it.

## Questions for the maintainer

Q1 and Q2 were settled with the maintainer on 2026-12-22; Q3 and Q4 stay open until after the trial.

- **Q1. Is decision 3 the way to go?** Yes, if the trial shows that it works in both products. The alternative is one framed page of ours, which needs no change to the sandbox and allows every pack, but in Claude works only with a Verified listing, or for some organizations.
- **Q2. Is a snapshot of the data enough (decision 5)?** Yes. Live data needs the server to fetch addresses that documents name.
- **Q3. Where does the server run, and under what name?** The [move to Cloudflare](cloudflare-move.md) isn't decided. The sites need no server code there; this does.
- **Q4. Who answers for the listing?** Each product asks for a privacy policy and a support contact.

## Terms

- **The chat:** Claude or ChatGPT, which runs the model and shows the view.
- **The view:** the HTML page an MCP app gives the chat, shown in a sandboxed frame in the conversation.
- **The chat's policy:** the content security policy the chat puts on the view, made from the addresses the app declares in `_meta.ui.csp`.
- **A framed address:** an origin the view loads in an `<iframe>`, declared in `frameDomains`.
- **A written-in frame:** an `<iframe>` whose document is in its `srcdoc` attribute. It has no address of its own, and the view's policy applies to it.

## What was tried

A host page, a sandbox proxy on another origin and an inner frame, as the [specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx) (2026-01-26, stable) describes them, with the policy from its template, line by line. The document was the test case, with 40 made-up rows: a `chart` and a searchable `data-table`.

| Shape | Framed address needed | Chrome | WebKit |
|---|---|---|---|
| The processor in the view | | can't compile | can't compile |
| **A.** The server processes, the view draws, frames from our address | yes | draws | draws |
| A, with no framed address declared | no | fallbacks only | fallbacks only |
| **B.** The view frames one page of ours, which does everything | yes | draws | draws |
| **C.** The server processes, the view draws, written-in frames | **no** | draws | draws |

- "Draws" is in host mode, checked in the pictures of A in Chrome, B in WebKit and C in both. In frame mode A and C ran without errors, but the page was cut off at 150 px, the frame's height when its container has none.
- C needed one line of the frame runtime changed: `new URL("strict.html", location.href)` throws in a written-in frame, whose `location` is `about:srcdoc`. The spike read `import.meta.url` instead.
- Processing took 26 to 28 ms in Node. The tree the view gets is 6 KB; the document with its data is 1.5 KB.

**Not tried:** the real products, their mobile apps, a chat's height limits, a document that changes, any other pack, and Firefox. A chat may use a stricter policy than the specification's. No component's attempt to reach the network from a written-in frame was tested.

## What each product allows

From their documentation, read 2026-12-22.

| | Claude | ChatGPT |
|---|---|---|
| Framed addresses | Community listing: blocked. Verified listing: those the listing allows. Custom connector: after the user allows them, for a limited set of organizations | Blocked unless declared; a justification at submission, and possibly a longer review |
| WebAssembly, `blob:` scripts | not mentioned | not mentioned |
| Without sign-in | yes, for public data | yes |
| Trying it privately | a custom connector, by its URL | a custom MCP server, by its URL or a tunnel |
| Listing | a form and a review, 3 to 5 screenshots; Community by default | a plugin upload and a review, the domain verified, test cases |

Neither documents a limit on a result's size or on the view's height. Claude's page doesn't say how it treats written-in frames: the rule is about origins, and these have none, but **Claude should be asked or tried before anything is built on it**. If it counts them as framed sites, C has no advantage over A.

## The tools

| Tool | Takes | Gives |
|---|---|---|
| `compmd_guide` | a section, or none | the ten rules and the list of sections, or that section |
| `find_components` | words, or a component's name | matching components, each with its parameters, an example and its import line |
| `check_document` | the text and its data files | the diagnostics, each with its code, line and suggested fix |
| `render_document` | the text and its data files | the view; for the model, the diagnostics and a line on what is shown |

- **`check_document` is apart from `render_document`** so that a model can fix its mistakes before the reader sees a broken page.
- All four only read.
- **A chat without views** gets the diagnostics as text, and the document is still readable Markdown. The specification asks for a useful text result in any case.

**How the model learns CompMD.** `spec/llms-full.txt` is 42 KB, too much to put in every conversation. The tools' descriptions say to read the guide first; without a section it gives the ten rules. `find_components` answers only from packs the server can draw, so a model never picks one that would show its fallback. The pack index has the rest, but they can't run here.

## The test case, step by step

1. The reader asks for last week's earthquakes in the USA as a searchable table with a chart.
2. The model reads the guide's rules and finds `data-table` and `chart`.
3. The model gets the data with the chat's own web tools, and writes it as `earthquakes.csv` beside the document, with the source and the date in the text.
4. It checks the document and fixes what is reported.
5. It renders it. The reader sees the page, and can switch to its text.

**The weak point is step 3:** the model copies every row, which costs output and can bring mistakes. It suits tens of rows, not thousands. A model without web tools can't do it at all, and should say so.

## Data

| Who fetches | For | Against |
|---|---|---|
| **The model** (chosen) | nothing to secure; the document is complete, and works anywhere | slow and error-prone for many rows |
| The server, from an address in the call | exact, any size | a server that fetches any address is open to abuse: needs a list of allowed sources, limits and caching |
| The document, in the view | always current | each origin must be declared to the chat beforehand |

A short list of sources the server may fetch is the natural second step, if a snapshot turns out not to be enough.

## Security

- **The document is untrusted,** even though the model wrote it: a web page the model read may have shaped it. It is processed with limits on size and time, and never as code.
- **Strict frames keep their own policy** inside the chat's, so both apply. The view, which can call tools, never runs a pack's code: registry packs are never trusted ([components from apps and packs](components-from-apps-and-packs.md)), CompMD's own included. In host mode the document's own Markdown and HTML are drawn in the view, by the renderer's rules for untrusted documents.
- **Data leaving through an address** is the known attack on chats. Remote images don't load, since only our own origin is declared. A link goes to the chat's own `ui/open-link`, on a click.
- **What can't be drawn shows its fallback:** `graphviz` and `jq`, which are WebAssembly; embeds, which are permissive and frame a provider; and components written in the document, whose code runs from `blob:` addresses.

## Hosting

- **The server keeps no state,** so any host that runs JavaScript and WebAssembly fits. It serves the tools, and the frames' and packs' files as [the serving contract](hosting.md) says.
- **Cost** isn't estimated: it needs a host (Q3) and a guess at use. Each render is one short computation, and files that never change can be cached.
- **Logs** hold counts, times and diagnostic codes, never text, data or addresses. The privacy policy says so.

## What it needs from CompMD

1. **`@compmd/sandbox`: written-in frames.** An option that gives the frame document's text instead of its address, with every address in it absolute and its origin named in its policy (the build's `source` already names one for desktop apps), and the runtime no longer reading `location`. The threats in [running components in the sandbox](running-components-in-the-sandbox.md) are gone through again for it, with tests that a component reaches no network.
2. **The server and the view,** in a folder of their own.
3. **Each component's parameters and an example,** as data the server searches. The pack index has the parameters; the examples come from the packs' demo documents, or are picked for each component.

## Steps

1. Try a written-in frame in Claude and in ChatGPT, with a view of a few lines. **This confirms decision 3 or reopens Q1,** and costs little.
2. The sandbox's option, with its threat review and tests.
3. The server and its four tools, tested with MCP's inspector.
4. The view: light and dark, the size it reports, the document's text, links.
5. The test case in both products, as a private connector.
6. The privacy policy and the listings.

## Sources

- The [MCP Apps specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx), 2026-01-26.
- Claude: [embedded sites](https://claude.com/docs/connectors/building/mcp-apps/embedded-sites.md), [design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines.md), [testing](https://claude.com/docs/connectors/building/testing.md), [submission](https://claude.com/docs/connectors/building/submission.md).
- ChatGPT: [building a UI](https://developers.openai.com/plugins/build/chatgpt-ui), [connecting](https://developers.openai.com/plugins/deploy/connect-chatgpt.md), [submission](https://developers.openai.com/apps-sdk/deploy/submission), [guidelines](https://developers.openai.com/apps-sdk/app-submission-guidelines).
