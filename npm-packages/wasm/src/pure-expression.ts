// A pure expression (spec §8.2), for a host's own value types: compiled once against its variables' types, then
// evaluated for each value, with nothing of a render.

import { PureExpression as Kept } from "../pkg/compmd_wasm.js";
import type { Diagnostic, Evaluated } from "./index.ts";

/** A type of spec §7.3, which a pure expression's variable has, typed as a param of it is (a `number` is a `double`). */
export type TypeName =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "array"
  | "object"
  | "length"
  | "space"
  | "color"
  | "tracks"
  | "areas"
  | "surface"
  | "border"
  | "radius"
  | "shadow"
  | "angle"
  | "name";

/** An expression that isn't pure, or isn't an expression: its F024, at its line and column in the expression. */
export class PureExpressionError extends Error {
  readonly diagnostic: Diagnostic;

  constructor(diagnostic: Diagnostic) {
    super(diagnostic.message);
    this.name = "PureExpressionError";
    this.diagnostic = diagnostic;
  }
}

/**
 * A pure expression (spec §8.2): one of a host's own, such as a value type's `read`, `show` and `check`, which reads
 * only the variables the host gives it. It is checked against their types once, here, so `md`, the `md.` functions
 * that read the render or the locale (`md.today()`, `md.number`) and a timestamp's getter without a time zone are
 * found before any value is. The module must be loaded first, with `init` or `initSync`; {@link PureExpression.free}
 * releases it.
 *
 * @example
 * const show = new PureExpression('"%d:%02d".format([int(value) / 60, int(value) % 60])', { value: "number" });
 * show.resultType;              // "string"
 * show.evaluate({ value: 65 }); // { value: "1:05" }
 *
 * @throws PureExpressionError when it isn't pure, or isn't an expression; Error when a variable's type isn't one.
 */
export class PureExpression {
  readonly #kept: Kept;
  /** The type it gives, as the checker writes it: `string`, `optional(double)`. */
  readonly resultType: string;

  constructor(source: string, variables: Record<string, TypeName>) {
    this.#kept = new Kept(source, JSON.stringify(variables));
    const diagnostic = this.#kept.diagnostic();
    if (diagnostic !== undefined) {
      this.#kept.free();
      throw new PureExpressionError(JSON.parse(diagnostic) as Diagnostic);
    }
    this.resultType = this.#kept.resultType() ?? "dyn";
  }

  /**
   * What it gives for `values`, one for each variable, as JSON gives them: `{value}`, as JSON gives it, an optional
   * none as `null`; or `{error}`, its F024 at its line and column in the expression (a division by zero, a time zone
   * that isn't an offset, too much work).
   */
  evaluate(values: Record<string, unknown>): Evaluated {
    return JSON.parse(this.#kept.evaluate(JSON.stringify(values))) as Evaluated;
  }

  /** Releases the module's memory for the expression. */
  free(): void {
    this.#kept.free();
  }
}
