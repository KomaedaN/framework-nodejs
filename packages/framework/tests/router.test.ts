import { beforeEach, describe, expect, it } from "vitest";
import { Route } from "../src/router";
import { url } from "../src/url";
import type { Middleware } from "../src/types";

const handler = async () => null;
const middleware: Middleware = async (_ctx, next) => next();

describe("Route", () => {
  beforeEach(() => {
    Route.reset();
  });

  it("trouve les routes", () => {
    Route.get("/users/{id}", handler);
    Route.post("/users/{id}", handler);
    Route.group(
      {
        prefix: "/users",
        name: "users.",
        version: "v2",
        middlewares: [middleware],
      },
      () => {
        Route.group({}, () => {
          Route.patch("/me", handler).name("me");
        });
      },
    );
    Route.delete("/users/me", handler);
    Route.load("v1");
    expect(Route.find("DELETE", "/v1/users/me").route?.prefix).toBe(
      "/v1/users/me",
    );
    expect(Route.find("PATCH", "/v2/users/me").route?.name).toBe("users.me");
    expect(Route.find("PUT", "/v1/users/42").allowed).toEqual(["GET", "POST"]);
  });

  it("génère les URL", () => {
    Route.get("/users/{id}", handler).name("show");
    Route.load("v1");
    expect(url("show", { id: "a/b c" })).toBe("/v1/users/a%2Fb%20c");
    expect(() => url("show")).toThrow("{id}");
    expect(() => url("inconnue")).toThrow("inconnue");
  });

  it("refuse un nom en double", () => {
    Route.get("/a", handler).name("same");
    Route.get("/b", handler).name("same");
    expect(() => Route.load("v1")).toThrow("same");
  });
});
