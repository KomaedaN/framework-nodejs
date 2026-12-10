export interface Config {
  server: { hostname: string; port: number };
  database: { url: string };
  jwt: { secret: string; expiresIn: number };
  bcrypt: { cost: number };
  cors: { enabled: boolean; origins: string[] };
  upload: { directory: string; maxSize: number; allowedTypes: string[] };
  securityHeaders: Record<string, string>;
  rateLimit: { max: number; windowMs: number };
  defaultVersion: string;
}

function checkText(name: string, value: string) {
  if (value.trim() === "") {
    throw new Error(`Config invalide : ${name} doit être une chaîne non vide`);
  }
}

function checkInteger(name: string, value: number, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Config invalide : ${name} doit être un entier entre ${min} et ${max}`,
    );
  }
}

export function validateConfig(config: Config) {
  checkText("server.hostname", config.server.hostname);
  checkInteger("server.port", config.server.port, 0, 65535);
  checkText("database.url", config.database.url);
  checkText("jwt.secret", config.jwt.secret);
  checkInteger("jwt.expiresIn", config.jwt.expiresIn, 1, 86400);
  checkInteger("bcrypt.cost", config.bcrypt.cost, 4, 31);
}
