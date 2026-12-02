import { describe, expect, it } from "vitest";
import { problemsOn, type PageEvents } from "./test-page.ts";

/** A page that logs `messages` and throws `errors` once it is watched. */
function pageThat(messages: [type: string, text: string][], errors: string[]): PageEvents & { happen(): void } {
  const consoles: ((message: { type(): string; text(): string }) => void)[] = [];
  const thrown: ((error: Error) => void)[] = [];
  return {
    on(event: "console" | "pageerror", listener: never) {
      if (event === "console") consoles.push(listener);
      else thrown.push(listener);
    },
    happen() {
      for (const [type, text] of messages) for (const listener of consoles) listener({ type: () => type, text: () => text });
      for (const message of errors) for (const listener of thrown) listener(new Error(message));
    },
  };
}

describe("problemsOn", () => {
  it("has every error the browser logs and every error nothing caught, not what the page only says", () => {
    const page = pageThat(
      [
        ["error", 'Error: <rect> attribute height: A negative value is not valid. ("-49")'],
        ["log", "Drawn"],
        ["warning", "Refused to load the script 'https://example.com/a.js'"],
        ["warning", "A font is slow"],
      ],
      ["x is not defined"],
    );
    const problems = problemsOn(page);
    page.happen();
    expect(problems).toEqual(['Error: <rect> attribute height: A negative value is not valid. ("-49")', "Refused to load the script 'https://example.com/a.js'", "x is not defined"]);
  });
});
