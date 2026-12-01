// A host's `objectField` as the processor's module calls it (spec §8.6): its answer as JSON text, as every value
// crosses into it, `{"value": …}`, `{}` when the field is unset, `{"error": "…"}` when the host couldn't read it.

import type { ObjectField } from "./index.ts";

/** `objectField`, answering as JSON text; `undefined` without one. */
export function objectFieldJson(objectField: ObjectField | undefined): ((type: string, id: string, field: string) => string) | undefined {
  if (!objectField) return undefined;
  return (type, id, field) => {
    try {
      const value = objectField(type, id, field);
      return value === undefined ? "{}" : JSON.stringify({ value });
    } catch (error) {
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  };
}
