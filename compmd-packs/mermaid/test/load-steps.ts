// The steps of a hook that loads a page, run against one deadline under vitest's timeout for a hook, so a step that
// doesn't finish in time ends in a report: which step, how long each one before it took, and what the page did, rather
// than vitest's bare "Hook timed out".

const PAST = "past the deadline";

/**
 * Steps of a hook, each timed, all within `budget` milliseconds of the first. `report` says what the page did when a
 * step is still running at the deadline; it gets half a second, so a page that answers nothing doesn't hold the report
 * past the hook's own timeout.
 */
export class LoadSteps {
  readonly deadline: number;
  private readonly start = Date.now();
  private readonly done: string[] = [];

  constructor(
    private readonly budget: number,
    private readonly report: () => Promise<string> = () => Promise.resolve(""),
  ) {
    this.deadline = this.start + budget;
  }

  /** What `work` gives, once it has; it throws the step's report if the deadline passes first, or if `work` fails. */
  async run<T>(name: string, work: () => Promise<T>): Promise<T> {
    const began = Date.now();
    const working = work();
    // The step may go on after the deadline: its failure then is no one's to report.
    working.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const past = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(PAST));
      }, Math.max(0, this.deadline - Date.now()));
    });
    try {
      const result = await Promise.race([working, past]);
      this.done.push(`${name} ${String(Date.now() - began)} ms`);
      return result;
    } catch (error) {
      const took = String(Date.now() - began);
      const what = error instanceof Error && error.message !== PAST ? `failed after ${took} ms: ${error.message}` : `hadn't finished after ${took} ms`;
      throw new Error(`${name} ${what}, ${String(Date.now() - this.start)} ms into the ${String(this.budget)} ms the page had to load. Before it: ${this.done.length > 0 ? this.done.join(", ") : "nothing"}. ${await this.pageReport()}`, { cause: error });
    } finally {
      clearTimeout(timer);
    }
  }

  private async pageReport(): Promise<string> {
    const late = new Promise<string>((resolve) => {
      setTimeout(() => {
        resolve("The page said nothing of itself in 0.5 s.");
      }, 500);
    });
    return Promise.race([this.report().catch((error: unknown) => `The page couldn't say what it did: ${String(error)}`), late]);
  }
}
