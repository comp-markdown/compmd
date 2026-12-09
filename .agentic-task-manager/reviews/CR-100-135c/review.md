+++
id = "01a20bda-27c7-7544-af57-8caf6b7b135c"
number = 100
title = "Developer Tools workers ended, their errors heard"
status = "approved"
tasks = ["CMD-293"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:39:36Z
updated = 2026-11-24T16:54:27Z
+++

Closes audit B9, R8, A2's devtools part and the devtools points of S29 and the smaller list.

- `worker-link.ts`: one link for both workers. Its port type is `WorkerPort<Sent, Received>`, with `error` and `terminate`. It hears a worker that died and reports it as a failure, and `close` ends the worker, after which nothing is sent or heard. `Session` and `ViewsClient` both use it and gain `close()`. A dead editor's worker is the session's `onFailure`, and what was sent is let go, so the next edit goes out rather than "Processing…" for good. A dead views' worker answers the view it was making as failed, and the next request goes.
- `Devtools.svelte`: the page's cleanup ends the editor's worker. `Panes.svelte`: an effect's cleanup closes the views' client when the panes go.
- `processing.ts`: an import whose fetch failed (a problem, or `resolve` throwing) is asked for again after the next edit. It isn't asked again as the document reopens with the failure, which would loop. The registry test that asserted "asks for it only once" now asserts this.
- `Panes.svelte`: the drawer's drag also ends on `pointercancel`.
- `fragment.ts`: `isOwnPassage` is a fragment alone (`#:~:text=…`); a link to another page with a text fragment is that page's.
- `views.ts`: the plain view's page has a policy, `PLAIN_POLICY` (`default-src 'none'; style-src 'unsafe-inline'; img-src data:`), so a remote image the document names isn't fetched.
- Tests: the session's dead worker and close; the views client's dead worker and close; the policy in the plain page; `isOwnPassage`; a failed pack asked again only after an edit; a cancelled drag leaves nothing listening. The three tests' fake workers are one, `fake-worker.ts`.

Not tested: the two component cleanups ending their workers on destroy. Mounting `Devtools.svelte` starts a real `Worker`, which the unit tests have none of; the `close` they call is tested on the clients.
