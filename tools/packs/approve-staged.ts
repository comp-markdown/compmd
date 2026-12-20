// Approving what npm has staged of a scope's packages, for `cargo make approve-packs` (the packs) and `cargo make
// approve-release` (a release's `@compmd/` packages): checkboxes, every version waiting for the author chosen; the
// chosen ones approved in the order they were staged. npm signs the author in itself, in the browser (the pinned npm's
// default `auth-type`, `web`), once for each approval: the registry's option to skip the second factor for five minutes
// is offered when publishing, not for `stage approve`. So for many versions it suggests npmjs.com's batch approval
// instead, which no command or API offers. With `dryRun` it lists them and approves nothing.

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
 * npm's arguments that approve a staged version. No `--otp`: npm signs the author in in the browser, which takes their
 * account's second factor (a passkey or a security key), where an authenticator's code may be none they have.
 */
export const approveArgs = (item: StagedPackage): string[] => ["stage", "approve", item.id];

/** From how many waiting versions the run suggests npmjs.com's batch, one confirmation for them all, over one each here. */
export const BATCH_FROM = 6;

/** What the run says when `count` versions wait: npmjs.com's batch, from `BATCH_FROM` on; nothing below it. */
export const batchAdvice = (count: number): string[] =>
  count < BATCH_FROM
    ? []
    : [
        `${String(count)} versions wait, and each approval here asks for its own confirmation in the browser.`,
        "For this many, approve them in one batch on npmjs.com, with one confirmation (up to 100 versions): your account's",
        "settings, Staged Packages, Add to batch on each, then Approve. Or choose only a few here.",
      ];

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
  const advice = batchAdvice(staged.filter(waiting).length);
  if (dryRun) {
    steps.log(`staged, ${String(staged.length)}; would offer them all, these chosen:`);
    for (const item of staged) steps.log(`  [${waiting(item) ? "x" : " "}] ${describe(item)}`);
    for (const line of advice) steps.log(line);
    return 0;
  }
  for (const line of advice) steps.log(line);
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
