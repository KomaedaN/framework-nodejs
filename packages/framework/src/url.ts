import { Route } from "./router";

export function url(name: string, params: Record<string, string> = {}) {
  const route = Route.routes.find((route) => route.name === name);
  if (route === undefined) {
    throw new Error(`Route inconnue : ${name}`);
  }
  let result = route.prefix;
  for (const key of Object.keys(params)) {
    result = result.replace(
      `{${key}}`,
      encodeURIComponent(String(params[key])),
    );
  }
  if (result.includes("{")) {
    throw new Error(`Paramètre manquant pour la route ${name} : ${result}`);
  }
  return result;
}
