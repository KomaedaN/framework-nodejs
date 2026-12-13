import type { Config } from "../src/config";

export const testConfig: Config = {
  server: { hostname: "127.0.0.1", port: 0 },
  database: { url: "postgres://test:test@localhost:5432/test" },
  jwt: { secret: "secret-de-test", expiresIn: 3600 },
  bcrypt: { cost: 4 },
  cors: { enabled: false, origins: [] },
  upload: {
    directory: "uploads-test",
    maxSize: 1000000,
    allowedTypes: ["image/png"],
  },
  securityHeaders: {},
  rateLimit: { max: 100, windowMs: 60000 },
  defaultVersion: "v1",
};
