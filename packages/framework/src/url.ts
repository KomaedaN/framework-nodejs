import { Route } from "./router";

export function url(name: string, params: Record<string, string> = {}) {
  const route = Route.routes.find((route) => route.name === name);
  if (route === undefined) {
    throw new Error(`Route inconnue : ${name}`);
  }
  let result = route.path;
  for (const [key, value] of Object.entries(params)) {
    result = result.replace(`{${key}}`, encodeURIComponent(value));
  }
  if (result.includes("{")) {
    throw new Error(`Paramètre manquant pour la route ${name} : ${result}`);
  }
  return result;
}
