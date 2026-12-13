import { describe, expect, it } from "vitest";
import { validateConfig } from "../src/config";
import { testConfig } from "./helpers";

describe("validateConfig", () => {
  it("accepte une config valide et refuse une valeur fausse", () => {
    expect(() => validateConfig(testConfig)).not.toThrow();
    expect(() =>
      validateConfig({ ...testConfig, jwt: { secret: "", expiresIn: 3600 } }),
    ).toThrow("jwt.secret");
    expect(() =>
      validateConfig({ ...testConfig, bcrypt: { cost: 2 } }),
    ).toThrow("bcrypt.cost");
  });
});
