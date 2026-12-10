import { matchPattern } from "./pattern";
import type { Handler, Middleware } from "./types";

interface Group {
  prefix: string;
  name: string;
  version: string;
  middlewares: Middleware[];
}

interface RouteEntry extends Group {
  method: string;
  handler: Handler;
}

export class Route {
  public static routes: RouteEntry[] = [];
  static #group: Group = { prefix: "", name: "", version: "", middlewares: [] };

  public static get(
    path: string,
    handler: Handler,
    ...middlewares: Middleware[]
  ) {
    return Route.add("GET", path, handler, middlewares);
  }

  public static post(
    path: string,
    handler: Handler,
    ...middlewares: Middleware[]
  ) {
    return Route.add("POST", path, handler, middlewares);
  }

  public static patch(
    path: string,
    handler: Handler,
    ...middlewares: Middleware[]
  ) {
    return Route.add("PATCH", path, handler, middlewares);
  }

  public static delete(
    path: string,
    handler: Handler,
    ...middlewares: Middleware[]
  ) {
    return Route.add("DELETE", path, handler, middlewares);
  }

  public static add(
    method: string,
    path: string,
    handler: Handler,
    middlewares: Middleware[],
  ) {
    const group = Route.#group;
    const route: RouteEntry = {
      method,
      prefix: group.prefix + path,
      name: "",
      version: group.version,
      middlewares: [...group.middlewares, ...middlewares],
      handler,
    };
    Route.routes.push(route);
    return {
      name: (name: string) => {
        route.name = group.name + name;
      },
    };
  }

  public static group(options: Partial<Group>, callback: () => void) {
    const parent = Route.#group;
    Route.#group = {
      prefix: parent.prefix + (options.prefix ?? ""),
      name: parent.name + (options.name ?? ""),
      version: options.version ?? parent.version,
      middlewares: [...parent.middlewares, ...(options.middlewares ?? [])],
    };
    callback();
    Route.#group = parent;
  }

  public static reset() {
    Route.routes = [];
  }

  public static load(defaultVersion: string) {
    const names: string[] = [];
    for (const route of Route.routes) {
      route.version = route.version || defaultVersion;
      route.prefix = `/${route.version}${route.prefix}`;
      if (route.name !== "" && names.includes(route.name)) {
        throw new Error(`Nom de route en double : ${route.name}`);
      }
      names.push(route.name);
    }
    Route.routes.sort(
      (a, b) => Number(a.prefix.includes("{")) - Number(b.prefix.includes("{")),
    );
  }

  public static find(method: string, path: string) {
    const allowed: string[] = [];
    for (const route of Route.routes) {
      const params = matchPattern(route.prefix, path);
      if (params === null) {
        continue;
      }
      allowed.push(route.method);
      if (route.method === method) {
        return { route, params, allowed };
      }
    }
    return { route: undefined, params: {}, allowed };
  }
}
