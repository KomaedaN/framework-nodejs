import { describe, expect, it } from "vitest";
import { matchPattern } from "../src/pattern";

describe("matchPattern", () => {
  it("lit les paramètres", () => {
    expect(matchPattern("/export/{nom}.json", "/export/a%20b.json")).toEqual({
      nom: "a b",
    });
    expect(matchPattern("/files/{path*}", "/files/a/b.png")).toEqual({
      path: "a/b.png",
    });
  });

  it("refuse ce qui ne correspond pas", () => {
    expect(matchPattern("/users", "/posts")).toBeNull();
    expect(matchPattern("/users", "/users/1")).toBeNull();
    expect(matchPattern("/users/{id}", "/users")).toBeNull();
    expect(matchPattern("/users/{id}", "/users/")).toBeNull();
  });
});
