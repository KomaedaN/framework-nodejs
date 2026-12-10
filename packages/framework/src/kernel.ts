import { createServer } from "node:http";
import type { Server, ServerResponse, IncomingMessage } from "node:http";
import type { Config } from "./config";
import { validateConfig } from "./config";
import { HttpError, normalizeError } from "./errors";
import type { ErrorBody } from "./errors";
import { send } from "./response";
import { Route } from "./router";
import type { Context, Middleware } from "./types";

export class Kernel {
  #config: Config;
  #server: Server | undefined;
  #middlewares: Middleware[] = [];
  #shutdown = () => {
    this.close().catch((error) => {
      console.error(error);
    });
  };

  public constructor(config: Config) {
    this.#config = config;
  }

  public use(middleware: Middleware) {
    this.#middlewares.push(middleware);
  }

  public async listen() {
    if (this.#server !== undefined) {
      throw new Error(`Kernel déjà démarré`);
    }
    validateConfig(this.#config);
    Route.load(this.#config.defaultVersion);
    const port = this.#config.server.port;
    const hostname = this.#config.server.hostname;
    const server = createServer((request, response) => {
      this.handle(request, response);
    });

    return new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, hostname, () => {
        console.log(`Http server listening on http://${hostname}:${port}`);
        server.off("error", reject);
        this.#server = server;
        process.once("SIGINT", this.#shutdown);
        process.once("SIGTERM", this.#shutdown);
        resolve();
      });
    });
  }

  public async handle(request: IncomingMessage, response: ServerResponse) {
    try {
      const address = new URL(String(request.url), "http://localhost");
      const found = Route.find(String(request.method), address.pathname);
      const route = found.route;

      let version = this.#config.defaultVersion;
      let middlewares = this.#middlewares;
      if (route !== undefined) {
        version = route.version;
        middlewares = middlewares.concat(route.middlewares);
      }

      const ctx: Context = {
        req: request,
        res: response,
        params: found.params,
        query: address.searchParams,
        body: undefined,
        version: version,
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
      if (!response.writableEnded) {
        send(request, response, 200, result);
      }
    } catch (error) {
      const httpError = normalizeError(error);
      const body: ErrorBody = {
        error: {
          code: httpError.code,
          message: httpError.message,
          details: httpError.details,
        },
      };
      send(request, response, httpError.status, body);
    }
  }

  public close() {
    return new Promise<void>((resolve, reject) => {
      process.off("SIGINT", this.#shutdown);
      process.off("SIGTERM", this.#shutdown);
      const server = this.#server;
      if (!server) {
        resolve();
        return;
      }
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        console.log("Server close");
        this.#server = undefined;
        resolve();
      });
    });
  }
}
