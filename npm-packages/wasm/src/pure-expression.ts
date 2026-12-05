// A pure expression (spec §8.2), for a host's own value types: compiled once against its variables' types, then
// evaluated for each value, with nothing of a render.

import { PureExpression as Kept } from "../pkg/compmd_wasm.js";
import type { Diagnostic, EvaluationResult, ObjectField, TypeDeclaration } from "./index.ts";
import { objectFieldJson } from "./object-field-json.ts";

/** The host's objects a pure expression's variables may be (spec §8.6). */
export interface PureObjects {
  /** The host's object types: a variable whose type is one of their identifiers is an object of it. */
  types: TypeDeclaration[];
  /** How the host gives an object's field, as for a document. */
  objectField: ObjectField;
}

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
 * @example
 * // A variable that is one of the host's objects, its fields read as the expression reads them.
 * const owner = new PureExpression("row.project.owner.name", { row: "Task" }, { types, objectField });
 * owner.evaluate({ row: { $object: "Task", id: "t1" } }); // { value: "Ana" }
 *
 * @throws PureExpressionError when it isn't pure, or isn't an expression; Error when a variable's type isn't one, or
 * the object types are refused.
 */
export class PureExpression {
  readonly #kept: Kept;
  readonly #objectField: ObjectField | undefined;
  /** The type it gives, as the checker writes it: `string`, `optional(double)`. */
  readonly resultType: string;

  /** `variables` name a type of spec §7.3 each ({@link TypeName}), or an object type of `objects.types`. */
  constructor(source: string, variables: Record<string, string>, objects?: PureObjects) {
    this.#kept = new Kept(source, JSON.stringify(variables), objects && JSON.stringify(objects.types));
    this.#objectField = objects?.objectField;
    const diagnostic = this.#kept.diagnostic();
    if (diagnostic !== undefined) {
      this.#kept.free();
      throw new PureExpressionError(JSON.parse(diagnostic) as Diagnostic);
    }
    this.resultType = this.#kept.resultType() ?? "dyn";
  }

  /**
   * What it gives for `values`, one for each variable, as JSON gives them, an object as `{ $object, id }`: `{value}`,
   * as JSON gives it, an optional none as `null`; or `{error}`, its F024 at its line and column in the expression (a
   * division by zero, a time zone that isn't an offset, a field the host couldn't read, too much work). Each call
   * reads the objects' fields afresh.
   */
  evaluate(values: Record<string, unknown>): EvaluationResult {
    return JSON.parse(this.#kept.evaluate(JSON.stringify(values), objectFieldJson(this.#objectField))) as EvaluationResult;
  }

  /** Releases the module's memory for the expression. */
  free(): void {
    this.#kept.free();
  }
}
