import { describe, expect, it } from "vitest";
import { ParentExpansion } from "./parent-expansion.ts";

describe("ParentExpansion", () => {
  it("passes a component's ask on to the parent, and tells it the parent's answer", () => {
    const asked: boolean[] = [];
    const told: boolean[] = [];
    const expansion = new ParentExpansion((on) => asked.push(on));
    expansion.ask(true, (on) => told.push(on));
    expansion.expanded(true);
    expansion.expanded(false);
    expect(asked).toEqual([true]);
    expect(told).toEqual([true, false]);
  });

  it("tells the component that asked last, and none once it is forgotten", () => {
    const first: boolean[] = [];
    const second: boolean[] = [];
    const tellFirst = (on: boolean) => first.push(on);
    const tellSecond = (on: boolean) => second.push(on);
    const expansion = new ParentExpansion(() => undefined);
    expansion.ask(true, tellFirst);
    expansion.ask(true, tellSecond);
    expansion.forget(tellFirst);
    expansion.expanded(true);
    expansion.forget(tellSecond);
    expansion.expanded(false);
    expect(first).toEqual([]);
    expect(second).toEqual([true]);
  });
});
