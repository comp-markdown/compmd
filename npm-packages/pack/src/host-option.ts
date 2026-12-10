// `compmd-pack dev --host`, as `vite --host` takes it: alone, every address; with an address, that one. Node's
// `parseArgs` has no option whose value is optional, so it is taken out of the arguments before them.

/** The CLI's commands, which never are `--host`'s address. */
const COMMANDS: ReadonlySet<string> = new Set(["build", "dev", "test"]);

/** The arguments without `--host`, and where the dev server listens: every address (`true`), or one. */
export interface HostOption {
  args: string[];
  host?: true | string;
}

/**
 * Takes `--host`, `--host <address>` or `--host=<address>` out of `args`. The word after a bare `--host` is its
 * address unless it is a flag or a command.
 *
 * @example
 * hostOption(["dev", "--host"]); // { args: ["dev"], host: true }
 * hostOption(["dev", "--host", "192.168.1.20", "--port", "4200"]); // { args: ["dev", "--port", "4200"], host: "192.168.1.20" }
 */
export function hostOption(args: readonly string[]): HostOption {
  const rest: string[] = [];
  let host: true | string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (arg.startsWith("--host=")) host = arg.slice("--host=".length) || true;
    else if (arg === "--host") {
      const next = args[index + 1];
      if (next !== undefined && !next.startsWith("-") && !COMMANDS.has(next)) {
        host = next;
        index += 1;
      } else host = true;
    } else rest.push(arg);
  }
  return host === undefined ? { args: rest } : { args: rest, host };
}
