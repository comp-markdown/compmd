// The Playwright guide's two rules a test is easy to write without (docs/code/playwright.md; Release 1.0's
// retrospective, R2: the guide had the rule, and a test was written and approved without it), as lint rules that read
// TypeScript's types: a browser is launched only through `guardOutside`, and a click in a frame goes through `clickIn`.

/** The types of a frame's content, as Playwright names them. */
const FRAME_TYPES = new Set(["Frame", "FrameLocator"]);

/** The name of the type of the expression `node`, as TypeScript sees it. */
function typeName(context, node) {
  const services = context.sourceCode.parserServices;
  return services.program.getTypeChecker().getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(node)).getSymbol()?.getName();
}

/** The expressions a chain such as `frame.locator("a").first()` is made of, from the outermost in. */
function* chainOf(node) {
  for (let at = node; at; ) {
    yield at;
    if (at.type === "CallExpression") at = at.callee;
    else if (at.type === "MemberExpression") at = at.object;
    else if (at.type === "AwaitExpression") at = at.argument;
    else if (at.type === "TSNonNullExpression") at = at.expression;
    else return;
  }
}

/** Whether `call` is `guardOutside(await <call>)`. */
const isGuarded = (call) => call.parent?.type === "AwaitExpression" && call.parent.parent?.type === "CallExpression" && call.parent.parent.callee.type === "Identifier" && call.parent.parent.callee.name === "guardOutside";

/** A Playwright browser's `launch` only as `guardOutside(await type.launch(…))`. */
const guardedLaunch = {
  meta: {
    type: "problem",
    docs: { description: "A browser is launched only through guardOutside, which answers the requests to other sites" },
    messages: { guard: "Launch the browser as guardOutside(await ….launch(…)) (@compmd/browser-test), and expect outsideOf(browser) empty after each test: docs/code/playwright.md, Other sites" },
    schema: [],
  },
  create(context) {
    return {
      "CallExpression[callee.type='MemberExpression'][callee.property.name='launch']"(node) {
        if (typeName(context, node.callee.object) === "BrowserType" && !isGuarded(node)) context.report({ node, messageId: "guard" });
      },
    };
  },
};

/** No `click()` on anything reached through a frame, but its page's own: `page.mainFrame()`. */
const clickInFrames = {
  meta: {
    type: "problem",
    docs: { description: "A click in a component's frame goes through clickIn, which waits for the frame to see the pointer" },
    messages: { clickIn: "Click in a frame with clickIn(target) (@compmd/pack/test-page), not click(): docs/code/playwright.md, Waiting" },
    schema: [],
  },
  create(context) {
    const inFrame = (node) => {
      for (const part of chainOf(node)) {
        if (part.type === "CallExpression" && part.callee.type === "MemberExpression" && part.callee.property.name === "mainFrame") return false;
        if (FRAME_TYPES.has(typeName(context, part))) return true;
      }
      return false;
    };
    return {
      "CallExpression[callee.type='MemberExpression'][callee.property.name='click']"(node) {
        if (inFrame(node.callee.object)) context.report({ node, messageId: "clickIn" });
      },
    };
  },
};

/** The rules, as an ESLint plugin. */
export const browserTests = { rules: { "guarded-launch": guardedLaunch, "click-in-frames": clickInFrames } };

/**
 * The config that holds `files` to both rules; the files are type-checked, which the rules read.
 *
 * @param {string[]} files The files that open browsers: tests, and tools.
 * @example
 * browserTestRules(["**\/*.test.ts"]);
 */
export function browserTestRules(files) {
  return { files, plugins: { "browser-tests": browserTests }, rules: { "browser-tests/guarded-launch": "error", "browser-tests/click-in-frames": "error" } };
}
