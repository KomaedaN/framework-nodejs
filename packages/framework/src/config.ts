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

function check(ok: boolean, name: string) {
  if (!ok) {
    throw new Error(`Config invalide : ${name}`);
  }
}

export function validateConfig(config: Config) {
  const port = config.server.port;
  check(config.server.hostname !== "", "server.hostname");
  check(Number.isInteger(port) && port >= 0 && port <= 65535, "server.port");
  check(config.database.url !== "", "database.url");
  check(config.jwt.secret !== "", "jwt.secret");
  check(config.jwt.expiresIn > 0, "jwt.expiresIn");
  check(config.bcrypt.cost >= 4 && config.bcrypt.cost <= 31, "bcrypt.cost");
}
