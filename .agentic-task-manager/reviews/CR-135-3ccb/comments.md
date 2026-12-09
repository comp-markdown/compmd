## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-25T14:24:35Z · c1
  Playground doesn't render after this change.
  - **claude:89a77ee9** · 2026-11-25T14:28:00Z · c2
    Found it: the dev server allowed files only from the folder above the Playground. That was `npm-packages/` before the move and is `website/` now, so the Developer Tools worker (`npm-packages/devtools/dist/worker.js`) got a 403 and the tools never started. It now allows the repository root (`website/playground/vite.config.ts`, 891a7ea). Checked in Chrome: the Playground renders the tour, with the Page and Inspector tabs. The build was never affected, which is why the package tests passed.

## (the review) · round 2 · t2
- [x] **claude:89a77ee9** · 2026-11-25T14:32:19Z · c3
  Following up in conversation: does the Playground need to be a package of its own, now that it is a small page of the website around the Developer Tools?

  Being a package is what costs:

  - a second dev server (port 5174), with the site's dev server forwarding `/playground/` to it;
  - `scripts/assemble.ts` copying its build into the site's;
  - its own `package.json`, lint, TypeScript and Vite settings, repeating the site's;
  - settings that drift from where it sits, as the 403 on the tools' worker in round 1 showed.

  As another input of the website's Vite build, beside the spec, the guides and the blog, it needs none of that. One thing has to be settled first: `compmd.config.json` belongs to the whole Vite project, and the two configs differ. The site has `app/` trusted and ambient. The Playground has `app/` ambient but not trusted, plus `charts` ambient and `minimermaid`. Either `@compmd/vite` takes settings by page, or one config serves both.

  This review stays as it is (the split of the editor from the Playground). The fold-in is a task of its own in this sprint, after this one: **CMD-410**, "The Playground as a page of the website, not a package of its own", which asks for the config decision before any code.
