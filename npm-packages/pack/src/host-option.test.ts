import { describe, expect, it } from "vitest";
import { hostOption } from "./host-option.ts";

describe("--host", () => {
  it("alone listens on every address", () => {
    expect(hostOption(["dev", "--host"])).toEqual({ args: ["dev"], host: true });
    expect(hostOption(["dev", "--host", "--port", "4200"])).toEqual({ args: ["dev", "--port", "4200"], host: true });
  });

  it("with an address listens on that one, written either way", () => {
    expect(hostOption(["dev", "--host", "192.168.1.20", "--port", "4200"])).toEqual({ args: ["dev", "--port", "4200"], host: "192.168.1.20" });
    expect(hostOption(["dev", "--host=192.168.1.20"])).toEqual({ args: ["dev"], host: "192.168.1.20" });
  });

  it("never takes a command for its address", () => {
    expect(hostOption(["--host", "dev"])).toEqual({ args: ["dev"], host: true });
  });

  it("is absent without the flag", () => {
    expect(hostOption(["dev", "--port", "4200"])).toEqual({ args: ["dev", "--port", "4200"] });
  });
});
