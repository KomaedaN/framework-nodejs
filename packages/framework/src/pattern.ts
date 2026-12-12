export function matchPattern(pattern: string, path: string) {
  const parts = pattern.split("/");
  const values = path.split("/");
  const params: Record<string, string> = {};

  for (let i = 0; i < parts.length; i++) {
    const part = String(parts[i]);
    const value = values[i];
    if (value === undefined) {
      return null;
    }
    if (part.endsWith("*}")) {
      params[part.slice(1, -2)] = values.slice(i).join("/");
      return params;
    }
    if (part.startsWith("{")) {
      const end = part.indexOf("}");
      const suffix = part.slice(end + 1);
      if (value === suffix || !value.endsWith(suffix)) {
        return null;
      }
      const raw = value.slice(0, value.length - suffix.length);
      params[part.slice(1, end)] = decodeURIComponent(raw);
    } else if (part !== value) {
      return null;
    }
  }

  if (values.length !== parts.length) {
    return null;
  }
  return params;
}
