export function matchPattern(pattern: string, path: string) {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  const params: Record<string, string> = {};

  for (let index = 0; index < patternParts.length; index++) {
    const part = patternParts[index];
    const value = pathParts[index];
    if (part === undefined || value === undefined) {
      return null;
    }
    if (part.endsWith("*}")) {
      params[part.slice(1, -2)] = pathParts.slice(index).join("/");
      return params;
    }
    if (part.startsWith("{")) {
      const end = part.indexOf("}");
      const suffix = part.slice(end + 1);
      if (value === suffix || !value.endsWith(suffix)) {
        return null;
      }
      params[part.slice(1, end)] = decodeURIComponent(
        value.slice(0, value.length - suffix.length),
      );
    } else if (part !== value) {
      return null;
    }
  }

  if (pathParts.length !== patternParts.length) {
    return null;
  }
  return params;
}
