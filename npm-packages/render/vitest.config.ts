import { svelte } from "@sveltejs/vite-plugin-svelte";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/** The page as it prints, or as it shows (`print` or `screen`): the print styles apply, in the page and its frames. */
const emulateMedia: BrowserCommand<[media: "print" | "screen"]> = async (context, media) => {
  if (context.provider.name !== "playwright") throw new Error("emulateMedia needs Playwright");
  await context.page.emulateMedia({ media });
};

/** A drag with the mouse's main button from the middle of the element `selector` finds, by `dx` and `dy`, in steps. */
const drag: BrowserCommand<[selector: string, dx: number, dy: number]> = async (context, selector, dx, dy) => {
  if (context.provider.name !== "playwright") throw new Error("drag needs Playwright");
  const box = await context.iframe.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} isn't shown`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await context.page.mouse.move(x, y);
  await context.page.mouse.down();
  await context.page.mouse.move(x + dx, y + dy, { steps: 5 });
  await context.page.mouse.up();
};

export default defineConfig({
  // Compiles the Svelte binding's runes and the test components.
  plugins: [svelte()],
  // Svelte's browser build, which `mount` needs.
  resolve: { conditions: ["browser"] },
  test: {
    projects: [
      { extends: true, test: { name: "unit", environment: "happy-dom", include: ["src/**/*.test.ts", "test/**/*.test.ts"], exclude: ["test/browser/**"] } },
      // What only a browser's layout says: how a component's box sizes what it holds. Chrome as installed, and WebKit.
      {
        extends: true,
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            commands: { emulateMedia, drag },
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
