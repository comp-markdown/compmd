import { describe, expect, it } from "vitest";
import { projectFileUrl } from "./project-file-url.ts";

const FILES = "http://127.0.0.1:4000/t/files/";

describe("projectFileUrl", () => {
  it("encodes each name of a file's path, and keeps a folder's trailing slash", () => {
    expect(projectFileUrl("songs/my tune#2.gp", FILES)).toBe("http://127.0.0.1:4000/t/files/songs/my%20tune%232.gp");
    expect(projectFileUrl("notes/", FILES)).toBe("http://127.0.0.1:4000/t/files/notes/");
    expect(projectFileUrl("", FILES)).toBe(FILES);
  });

  it("writes a file's URL as an image's address read against the base of its folder", () => {
    expect(projectFileUrl("songs/my tune.gp", FILES)).toBe(new URL("./my%20tune.gp", projectFileUrl("songs/", FILES)).href);
  });
});
