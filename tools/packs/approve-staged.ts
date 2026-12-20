// Approving what npm has staged of a scope's packages, for `cargo make approve-packs` (the packs) and `cargo make
// approve-release` (a release's `@compmd/` packages): checkboxes, every version waiting for the author chosen; the
// chosen ones approved in the order they were staged. npm signs the author in itself, in the browser (the pinned npm's
// default `auth-type`, `web`, as the placeholders' publishing does), where its page offers to skip the second factor for
// five minutes from the same IP address, so one confirmation approves them all. With `dryRun` it lists them and
// approves nothing.

import checkbox from "@inquirer/checkbox";
import { readNpm, runNpm, type RunNpm } from "./npm.ts";
import { describe, stagedIn, waiting, type StagedPackage } from "./staged.ts";

/** What `approveStaged` does through: each a stub in its tests. */
export interface Steps {
  /** `npm stage list --json`'s output. */
  list(): string;
  /** The ones the author chooses among `items`, those with `chosen` checked at first. */
  choose(items: readonly StagedPackage[], chosen: (item: StagedPackage) => boolean): Promise<StagedPackage[]>;
  npm: RunNpm;
  log(line: string): void;
}

/** What to approve: the packages of `scope` (`@compmd`), named `what` in messages ("the packs"). */
export interface ApprovalRun {
  scope: string;
  what: string;
  dryRun: boolean;
}

/**
 * npm's arguments that approve a staged version. No `--otp`: a one-time code given there would skip npm's browser
 * sign-in, and with it the page's five-minute option, so each approval would need a code of its own once it expired.
 */
export const approveArgs = (item: StagedPackage): string[] => ["stage", "approve", item.id];

/**
 * Approves the staged versions of `scope` the author chooses, oldest first.
 *
 * @returns The exit code: 0, also when nothing is staged or nothing chosen.
 * @throws Error when npm fails, after the versions before it are approved.
 */
export async function approveStaged({ scope, what, dryRun }: ApprovalRun, steps: Steps): Promise<number> {
  const staged = stagedIn(steps.list(), scope);
  if (staged.length === 0) {
    steps.log(`npm has nothing staged for ${what}`);
    return 0;
  }
  if (dryRun) {
    steps.log(`staged, ${String(staged.length)}; would offer them all, these chosen:`);
    for (const item of staged) steps.log(`  [${waiting(item) ? "x" : " "}] ${describe(item)}`);
    return 0;
  }
  const chosen = await steps.choose(staged, waiting);
  // In the order they were staged, whatever order the list gave them back in.
  const approving = staged.filter((item) => chosen.includes(item));
  if (approving.length === 0) {
    steps.log("nothing chosen: nothing approved");
    return 0;
  }
  for (const item of approving) {
    steps.npm(approveArgs(item));
    steps.log(`approved ${describe(item)}`);
  }
  return 0;
}

/** The steps as they run: the pinned npm, and the checkboxes in the terminal. */
export const terminalSteps: Steps = {
  list: () => readNpm(["stage", "list", "--json"]),
  choose: (items, chosen) =>
    checkbox<StagedPackage>({
      message: "Approve, in the order they were staged (space toggles, a toggles all, Enter approves):",
      choices: items.map((item) => ({ name: describe(item), value: item, checked: chosen(item) })),
      pageSize: 20,
    }),
  npm: runNpm,
  log: (line) => {
    console.log(line);
  },
};

/** Runs `approveStaged` for `approving` with the terminal's steps, as a command does: its exit code, errors said. */
export async function runApproving(approving: Omit<ApprovalRun, "dryRun">): Promise<void> {
  try {
    process.exitCode = await approveStaged({ ...approving, dryRun: process.argv.includes("--dry-run") }, terminalSteps);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
