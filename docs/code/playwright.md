# Playwright

The repository's own rules for browser tests with Playwright: what a test asserts, what it may reach, how it waits, and what it may cost.

## What a test asserts

- **What a user sees and does.** A test acts as a user would (click, type, press keys, choose from a menu) and asserts what they would see: text, roles and labels, which element has focus, what is enabled. Find elements as a user does, by role and accessible name (`getByRole("button", { name: "Run" })`), then by label or text; a test ID only where nothing a user sees names the element.
- **Computed styles only where the style is the behaviour:** the theme's colours in light and dark, a hidden element that must stay hidden, the colour scheme a frame follows. Not to pin a look.
- **Geometry only where layout is the point:** a page no wider than the window, a frame as tall as its content. Each such check says its tolerance (`within 1px`) and why.
- **No screenshot comparison by default.** A screenshot fails on any change of fonts, antialiasing or browser version, so its baseline gets updated until the test passes, and then it guards nothing. It is kept for a few critical places only, agreed with the maintainer and listed here. An updated baseline is reviewed like code.

*Critical places with a screenshot:* none yet.

## Other sites

- **A test reaches no site but its own servers.** Every browser a test launches goes through `guardOutside` (`@compmd/browser-test`, a private workspace package): each request over `http:` or `https:` to an address that isn't a loopback one (`localhost`, `127.0.0.1`, `[::1]`) is answered empty (a page's own `blob:` and `data:` addresses never reach the network), and the test expects none after each test, `expect(outsideOf(browser)).toEqual([])`, which names each address. A site the test doesn't control (an embed's provider, npm, a font) is slow, down or noisy at times, and a test that reaches it passes or fails with it (CMD-721).
- **What a test expects from a site, it answers itself,** with `route` on its page or context: Playwright runs the routes added last first, so a test's own routes come before the guard's. The pack tools that open browsers (`take-previews.ts`, `settle-times.ts`) are guarded too, and say which addresses they answered empty.

## The lint

The rules above that a test is easy to write without are lint rules (`eslint.browser-tests.js`), which read TypeScript's types: every package's lint holds its `*.test.ts` files to them, and the guides' lint holds their tests (CMD-727).

- `browser-tests/guarded-launch`: a Playwright browser is launched only as `guardOutside(await type.launch(…))`.
- `browser-tests/click-in-frames`: no `click()` on anything reached through a `Frame` or a `FrameLocator` (a frame kept in a variable too), but the page's own `mainFrame()`: a click in a frame is `clickIn(target)`.

## When a check fails

- **Find why before changing the test.** A failing layout or geometry check is a bug until shown otherwise: "the page is 1px wider than the window" on CI's Linux runner was a header that overflowed with Linux's fonts, fixed in the CSS, not in the check.
- **A check that fails only on CI's machine is reproduced there** (`cargo make linux`), with its fonts and browser, before anything changes.
- Never loosen a tolerance, raise a timeout or skip a test to make CI green without saying so in the commit and agreeing it.

## Waiting

- **Wait for a condition, never for time.** Use Playwright's web-first assertions, which retry until they hold (`await expect(locator).toHaveText(…)`), or `expect.poll` for a value outside the page. No `page.waitForTimeout`, no fixed `setTimeout` before an assertion: a wait that holds alone fails when tests run at once on CI's four cores.
- **A test takes under 5 seconds,** vitest's default timeout, which no test raises; 10 seconds is a rare exception, agreed with the maintainer. A poll waits at most 4 seconds. What takes longer (a build, a print) is done once beforehand (*Cost*), not in a test.
- **A click in a component's frame waits for the frame to see the pointer.** Chrome runs the frame in a process of its own and routes a click into it by where it last presented the frame: just after the frame moved (a scroll, which a click itself may cause) or got its place, the click goes to the page under it. A pack's test clicks with `clickIn(target)` (`@compmd/pack/test-page`), which moves the pointer over the element until its own frame says it is hovered, then clicks. A window too tall to scroll doesn't prevent it: a first click just after the page settled went astray there too.
- A test asserts the last thing it waits for: after a render reports `rendered`, wait for the report, not for a moment after the text appears.
- **A test waits for the state it checks, and reads what it compares in one `evaluate`.** It polls for the final state it asserts, not for a sign that the state is coming, and reads every value it compares in a single `evaluate`, so they are of one moment. On a busy runner the page goes on between two reads: the word cloud's dark-scheme test waited for the frame's scheme, then read the drawing's colour, and the host sends the scheme and the colours in two messages, so it read the new scheme with the old colour (CMD-681). It now polls for `{ scheme, ink }` read together, then asserts the fills. Three tests failed this way, only under load (CMD-679, CMD-680, CMD-681).
- **A failure that only load shows is reproduced in a container with its cores capped** (CMD-683), what, how long and when agreed with the maintainer first, never on the machine itself, which others share.

## Cost

Browser tests are CI's slowest part, most of it in setup, not in the checks.

- **One browser per file,** launched in `beforeAll` and shared by its tests, each in a new page or context of its own.
- **One page per browser,** loaded in `beforeAll`, which waits until everything the tests read has drawn, with a plain loop (`expect.poll` runs only in a test). A test that changes the page (a scheme, print media, a menu's choice, the window's size) puts it back in `finally`, and waits until it is.
- **An app is built once beforehand,** by the test project's `globalSetup`, before any test runs, and served by each file. The build runs in a Node process of its own (`execFileSync(process.execPath, [script])`): vitest runs a setup file in Vite's module runner, which lacks the `import.meta.resolve` CompMD's Vite plugin needs.
- Each test still passes alone (`-t <name>`): what it needs is opened in `beforeAll` or built beforehand, not by a test before it.

## Browsers

- **Chrome and WebKit:** what runs in a page is tested in both. WebKit on Linux (CI) and on macOS differ in fonts and some timing.
