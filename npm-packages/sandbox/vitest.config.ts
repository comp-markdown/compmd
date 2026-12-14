import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import { attributeOf } from "./test/commands/attribute-of.ts";
import { clickIn } from "./test/commands/click-in.ts";
import { consoleLines, listenToConsole } from "./test/commands/console-lines.ts";
import { countOf } from "./test/commands/count-of.ts";

/** The page as it prints, or as it shows (`print` or `screen`): the print styles apply, in the page and its frames. */
const emulateMedia: BrowserCommand<[media: "print" | "screen"]> = async (context, media) => {
  if (context.provider.name !== "playwright") throw new Error("emulateMedia needs Playwright");
  await context.page.emulateMedia({ media });
};

export default defineConfig({
  test: {
    projects: [
      "./vitest.unit.config.ts",
      // What takes seconds for real: every grammar loaded, a thread kept busy.
      { test: { name: "integration", environment: "node", include: ["src/**/*.integration.test.ts"] } },
      // What the sandbox rests on is the browser's: frames, origins, policies. Chrome as installed, and WebKit, the
      // engine of an application's web view on macOS and Linux.
      {
        test: {
          name: "browser",
          include: ["test/**/*.test.ts"],
          globalSetup: ["test/setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            commands: { emulateMedia, clickIn, attributeOf, countOf, listenToConsole, consoleLines },
            instances: [
              { browser: "chromium", provider: playwright({ launchOptions: { channel: "chrome" } }) },
              { browser: "webkit", provider: playwright() },
            ],
          },
        },
      },
    ],
  },
});
