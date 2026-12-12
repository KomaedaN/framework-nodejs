import type { IncomingMessage, ServerResponse } from "node:http";

export interface User {
  id: string;
  role: string;
}

export interface Context {
  req: IncomingMessage;
  res: ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  version: string;
  name: string;
  user?: User;
}

export type Handler = (ctx: Context) => Promise<unknown>;

export type Next = () => Promise<void>;

export type Middleware = (ctx: Context, next: Next) => Promise<void>;
