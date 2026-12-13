import { matchPattern } from "./pattern";
import type { Handler, Middleware } from "./types";

interface Group {
  prefix: string;
  name: string;
  version: string;
  middlewares: Middleware[];
}

interface RouteEntry {
  method: string;
  path: string;
  name: string;
  version: string;
  middlewares: Middleware[];
  handler: Handler;
}

export class Route {
  static routes: RouteEntry[] = [];
  static current: Group = {
    prefix: "",
    name: "",
    version: "",
    middlewares: [],
  };

  static get(path: string, handler: Handler, ...middlewares: Middleware[]) {
    return Route.add("GET", path, handler, middlewares);
  }

  static post(path: string, handler: Handler, ...middlewares: Middleware[]) {
    return Route.add("POST", path, handler, middlewares);
  }

  static patch(path: string, handler: Handler, ...middlewares: Middleware[]) {
    return Route.add("PATCH", path, handler, middlewares);
  }

  static delete(path: string, handler: Handler, ...middlewares: Middleware[]) {
    return Route.add("DELETE", path, handler, middlewares);
  }

  static add(
    method: string,
    path: string,
    handler: Handler,
    middlewares: Middleware[],
  ) {
    const route: RouteEntry = {
      method,
      path: Route.current.prefix + path,
      name: "",
      version: Route.current.version,
      middlewares: [...Route.current.middlewares, ...middlewares],
      handler,
    };
    Route.routes.push(route);
    const prefix = Route.current.name;
    return {
      name: (name: string) => {
        route.name = prefix + name;
      },
    };
  }

  static group(options: Partial<Group>, callback: () => void) {
    const parent = Route.current;
    Route.current = {
      prefix: parent.prefix + (options.prefix ?? ""),
      name: parent.name + (options.name ?? ""),
      version: options.version ?? parent.version,
      middlewares: [...parent.middlewares, ...(options.middlewares ?? [])],
    };
    callback();
    Route.current = parent;
  }

  static reset() {
    Route.routes = [];
  }

  static load(defaultVersion: string) {
    const names: string[] = [];
    for (const route of Route.routes) {
      route.version = route.version || defaultVersion;
      route.path = `/${route.version}${route.path}`;
      if (route.name !== "" && names.includes(route.name)) {
        throw new Error(`Nom de route en double : ${route.name}`);
      }
      names.push(route.name);
    }
    Route.routes.sort(
      (a, b) => Number(a.path.includes("{")) - Number(b.path.includes("{")),
    );
  }

  static find(method: string, path: string) {
    const allowed: string[] = [];
    for (const route of Route.routes) {
      const params = matchPattern(route.path, path);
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
