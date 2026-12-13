import { createServer } from "node:http";
import type { Server, ServerResponse, IncomingMessage } from "node:http";
import type { Config } from "./config";
import { validateConfig } from "./config";
import { HttpError, normalizeError } from "./errors";
import { send } from "./response";
import { Route } from "./router";
import type { Context, Middleware } from "./types";

export class Kernel {
  #config: Config;
  #server: Server | undefined;
  #middlewares: Middleware[] = [];
  #closers: (() => Promise<void>)[] = [];
  #shutdown = () => this.close();

  constructor(config: Config) {
    this.#config = config;
  }

  use(middleware: Middleware) {
    this.#middlewares.push(middleware);
  }

  // Ressources à fermer après le serveur, par exemple le pool SQL
  onClose(closer: () => Promise<void>) {
    this.#closers.push(closer);
  }

  async listen() {
    validateConfig(this.#config);
    Route.load(this.#config.defaultVersion);
    const { hostname, port } = this.#config.server;
    const server = createServer(this.handle);
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, hostname, resolve);
    });
    this.#server = server;
    process.once("SIGINT", this.#shutdown);
    process.once("SIGTERM", this.#shutdown);
    console.log(`Http server listening on http://${hostname}:${port}`);
  }

  handle = async (request: IncomingMessage, response: ServerResponse) => {
    try {
      const address = new URL(String(request.url), "http://localhost");
      const found = Route.find(String(request.method), address.pathname);
      const route = found.route;

      const middlewares = [...this.#middlewares, ...(route?.middlewares ?? [])];

      const ctx: Context = {
        req: request,
        res: response,
        params: found.params,
        query: address.searchParams,
        body: undefined,
        version: route?.version ?? this.#config.defaultVersion,
        name: route?.name ?? "",
      };
      let result: unknown;

      const run = async (index: number): Promise<void> => {
        const middleware = middlewares[index];
        if (middleware !== undefined) {
          await middleware(ctx, () => run(index + 1));
          return;
        }
        if (route === undefined) {
          if (found.allowed.length === 0) {
            throw new HttpError(404, "NOT_FOUND", "Route introuvable");
          }
          response.setHeader("Allow", found.allowed.join(", "));
          throw new HttpError(
            405,
            "METHOD_NOT_ALLOWED",
            "Méthode non autorisée",
          );
        }
        result = await route.handler(ctx);
      };

      await run(0);
      send(response, 200, result);
    } catch (error) {
      const { status, code, message, details } = normalizeError(error);
      send(response, status, { error: { code, message, details } });
    }
  };

  async close() {
    process.off("SIGINT", this.#shutdown);
    process.off("SIGTERM", this.#shutdown);
    const server = this.#server;
    this.#server = undefined;
    if (server !== undefined) {
      await new Promise((resolve) => server.close(resolve));
      console.log("Server close");
    }
    for (const closer of this.#closers.splice(0)) {
      await closer();
    }
  }
}
