// compmd-ts-mode's drawing checked in a terminal Emacs (`emacs -nw`), against local builds: Emacs runs in a tmux
// session of its own with test/interactive.el, and the check reads its screen, which a batch Emacs doesn't have.
// `cargo make emacs-terminal-check` builds what it needs and runs it:
//
//   node editors/emacs/test/terminal.ts
//
// It exits 0 when everything holds, else 1, saying what didn't.

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const repository = resolve(import.meta.dirname, "../../..");
const failures: string[] = [];

function check(holds: boolean, what: string): void {
  console.log(`${holds ? "ok  " : "FAIL"} ${what}`);
  if (!holds) failures.push(what);
}

// A CompMD project with a heading and a container.
const folder = mkdtempSync(join(tmpdir(), "compmd-emacs-terminal-"));
writeFileSync(join(folder, "compmd.config.json"), "{}\n");
writeFileSync(
  join(folder, "tides.comp.md"),
  [
    "# Tides", "", "::: note", "The tide is in.", "::: /note", "", "| Tide | Time |", "| --- | ---: |", "| Low | 12:30 |", "",
    // Below the first screen and the lines planned around it, a heading a jump to the end shows; short enough that the
    // lines planned around the end start within the margin's length of the top, but below the table.
    ...Array.from({ length: 70 }, (_, index) => `Line ${index + 1} of the log.\n`),
    "## Far out", "", "The end.", "",
  ].join("\n"),
);

const tmux = (...args: string[]): string =>
  execFileSync("tmux", ["-L", "compmd-emacs-check", "-f", "/dev/null", ...args], { encoding: "utf8", stdio: "pipe" });
const screen = (): string[] => tmux("capture-pane", "-p", "-t", "emacs").split("\n");
const keys = (...keys: string[]): string => tmux("send-keys", "-t", "emacs", ...keys);

async function until(holds: (rows: string[]) => boolean): Promise<boolean> {
  for (let tries = 0; tries < 100; tries += 1) {
    if (holds(screen())) return true;
    await sleep(200);
  }
  return false;
}

tmux(
  "new-session", "-d", "-s", "emacs", "-x", "100", "-y", "30", "-c", folder, "-e", "TERM=xterm-256color",
  "emacs", "-nw", "-Q", "-l", join(repository, "editors/emacs/test/interactive.el"), "tides.comp.md",
);
try {
  // Each row may start with Flymake's margin, a column of its own.
  const heading = (rows: string[]) => rows.find((row) => row.includes("Tides")) ?? "";
  const drawn = (rows: string[]) => /^.?H1 Tides/.test(heading(rows));
  check(await until((rows) => rows.some((row) => /^.?│ The tide is in\./.test(row))), "the container's line has its gutter before it");
  check(screen().some((row) => /^.?::: note$/.test(row.trimEnd())), "its opener is as written, with no gutter");
  // An unaligned table, its cells padded in the drawing: each row's last pipe at the same column.
  const table = screen().filter((row) => /[┌├└]|│ (Tide|Low)/.test(row)).map((row) => row.trimEnd().length);
  check(table.length === 5 && table.every((width) => width === table[0]), `an unaligned table's box lines up: ${table.join(", ")}`);
  // The cursor starts on the heading's line, which shows as written until it leaves.
  check(/^.?# Tides/.test(heading(screen())), "the heading shows as written while the cursor is on its line");
  keys("C-n", "C-n", "C-n");
  check(await until(drawn), "and is drawn when the cursor leaves: its # as its level, H1");
  keys("M-<");
  check(await until((rows) => /^.?# Tides/.test(heading(rows))), "and gives way again when the cursor comes back");
  // A jump to the end, 150 lines down: the lines shown there are planned and drawn, and so are the top's again after.
  keys("M->");
  check(await until((rows) => rows.some((row) => /^.?H2 Far out/.test(row))), "a jump to the end draws what it shows: a heading as H2");
  keys("M-<");
  check(await until((rows) => rows.some((row) => /^.?┌──────┬/.test(row))), "and a jump back to the start draws what is there: the table's box");
} finally {
  if (failures.length > 0) console.log(`the screen:\n${screen().join("\n")}`);
  try {
    keys("C-x", "C-c");
    await sleep(300);
    keys("y");
    await sleep(200);
    tmux("kill-server");
  } catch {
    // Gone already.
  }
}

if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
console.log("all hold");
