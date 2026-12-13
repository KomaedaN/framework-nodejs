import type { Config } from "@koma/framework";

export const config: Config = {
  server: {
    hostname: process.env["HOST"] ?? "0.0.0.0",
    port: Number(process.env["PORT"]),
  },
  database: { url: process.env["DATABASE_URL"] ?? "" },
  jwt: { secret: process.env["JWT_SECRET"] ?? "", expiresIn: 3600 },
  bcrypt: { cost: 12 },
  cors: { enabled: true, origins: ["http://localhost:5173"] },
  upload: {
    directory: "uploads",
    maxSize: 5000000,
    allowedTypes: ["image/png", "image/jpeg"],
  },
  securityHeaders: { "X-Content-Type-Options": "nosniff" },
  rateLimit: { max: 100, windowMs: 60000 },
  defaultVersion: "v1",
};
