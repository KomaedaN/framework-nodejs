import { HttpError } from "./errors";

export type Validator<T> = (
  value: unknown,
  path: string,
  errors: Record<string, string>,
) => T;

export function string(
  min = 0,
  max = Infinity,
  pattern = /.*/,
): Validator<string> {
  return (value, path, errors) => {
    if (
      typeof value !== "string" ||
      value.length < min ||
      value.length > max ||
      !pattern.test(value)
    ) {
      errors[path] = "chaîne invalide";
    }
    return value as string;
  };
}

export function number(
  min = -Infinity,
  max = Infinity,
  integer = false,
): Validator<number> {
  return (value, path, errors) => {
    if (
      typeof value !== "number" ||
      value < min ||
      value > max ||
      (integer && !Number.isInteger(value))
    ) {
      errors[path] = "nombre invalide";
    }
    return value as number;
  };
}

export function boolean(): Validator<boolean> {
  return (value, path, errors) => {
    if (typeof value !== "boolean") {
      errors[path] = "booléen attendu";
    }
    return value as boolean;
  };
}

export function date(): Validator<Date> {
  return (value, path, errors) => {
    if (!(value instanceof Date)) {
      errors[path] = "date attendue";
    }
    return value as Date;
  };
}

export function nullable<T>(validator: Validator<T>): Validator<T | null> {
  return (value, path, errors) => {
    if (value === null) {
      return null;
    }
    return validator(value, path, errors);
  };
}

export function oneOf<T extends string>(values: T[]): Validator<T> {
  return (value, path, errors) => {
    if (!values.includes(value as T)) {
      errors[path] = "valeur non autorisée";
    }
    return value as T;
  };
}

export function array<T>(item: Validator<T>): Validator<T[]> {
  return (value, path, errors) => {
    if (!Array.isArray(value)) {
      errors[path] = "tableau attendu";
      return [];
    }
    return value.map((element, index) =>
      item(element, `${path}[${index}]`, errors),
    );
  };
}

export function optional<T>(
  validator: Validator<T>,
  defaultValue?: T,
): Validator<T | undefined> {
  return (value, path, errors) => {
    if (value === undefined) {
      return defaultValue;
    }
    return validator(value, path, errors);
  };
}

export function object<S extends Record<string, Validator<unknown>>>(
  shape: S,
): Validator<{ [K in keyof S]: ReturnType<S[K]> }> {
  return (value, path, errors) => {
    const result: Record<string, unknown> = {};
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      errors[path] = "objet attendu";
    } else {
      const input = value as Record<string, unknown>;
      for (const [key, validator] of Object.entries(shape)) {
        result[key] = validator(
          input[key],
          path === "" ? key : `${path}.${key}`,
          errors,
        );
      }
    }
    return result as { [K in keyof S]: ReturnType<S[K]> };
  };
}

export function validate<T>(validator: Validator<T>, value: unknown) {
  const errors: Record<string, string> = {};
  const result = validator(value, "", errors);
  if (Object.keys(errors).length > 0) {
    throw new HttpError(422, "VALIDATION_FAILED", "Données invalides", errors);
  }
  return result;
}
