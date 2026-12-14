// The browser tests' lint rules (`eslint.browser-tests.js`), on a test of the Mermaid pack's, with its types: what each
// refuses, and what it lets through.
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ESLint } from "eslint";

const PACK = join(import.meta.dirname, "../../../compmd-packs/mermaid");
const eslint = new ESLint({ cwd: PACK });

/** The browser rules' messages for `body`, as the text of `test/page.test.ts`. */
async function browserProblems(body: string): Promise<string[]> {
  const head = 'import { guardOutside } from "@compmd/browser-test";\nimport { clickIn } from "@compmd/pack/test-page";\nimport { chromium, type Page } from "playwright";\n';
  const [result] = await eslint.lintText(`${head}${body}\n`, { filePath: join(PACK, "test/page.test.ts") });
  return (result?.messages ?? []).filter((message) => message.ruleId?.startsWith("browser-tests/")).map((message) => message.ruleId ?? "");
}

describe("the browser tests' lint", () => {
  it("refuses a browser launched without guardOutside, and lets a guarded one through", async () => {
    assert.deepEqual(await browserProblems("export const bare = await chromium.launch();"), ["browser-tests/guarded-launch"]);
    assert.deepEqual(await browserProblems("export const guarded = guardOutside(await chromium.launch());"), []);
  });

  it("refuses click() through a frame, a frame locator or a frame kept in a variable, and lets clickIn and the page's own clicks through", async () => {
    assert.deepEqual(await browserProblems('export const f = async (page: Page) => page.frameLocator("iframe").locator("a").click();'), ["browser-tests/click-in-frames"]);
    assert.deepEqual(await browserProblems('export const f = async (page: Page) => page.locator("iframe").contentFrame().getByRole("button").click();'), ["browser-tests/click-in-frames"]);
    assert.deepEqual(await browserProblems('export const f = async (page: Page) => { const frame = page.frames()[1]!; await frame.locator("a").click(); };'), ["browser-tests/click-in-frames"]);
    assert.deepEqual(await browserProblems('export const f = async (page: Page) => clickIn(page.frameLocator("iframe").locator("a"));'), []);
    assert.deepEqual(await browserProblems('export const f = async (page: Page) => { await page.locator("a").click(); await page.mainFrame().locator("b").click(); };'), []);
  });
});
