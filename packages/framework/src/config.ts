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
