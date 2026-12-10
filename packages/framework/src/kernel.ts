import { createServer } from "node:http";
import type { Server, ServerResponse, IncomingMessage } from "node:http";
import type { Config } from "./config";
import { validateConfig } from "./config";

export class Kernel {
  #config: Config;
  #server: Server | undefined;
  #shutdown = () => {
    this.close().catch((error) => {
      console.error(error);
    });
  };

  public constructor(config: Config) {
    this.#config = config;
  }

  public async listen() {
    if (this.#server !== undefined) {
      throw new Error(`Kernel déjà démarré`);
    }
    validateConfig(this.#config);
    const { port, hostname } = this.#config.server;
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

  public handle(request: IncomingMessage, response: ServerResponse) {
    response.end("Hello from kernel test");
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
