import type { IncomingMessage, ServerResponse } from "node:http";

export type Serializer = (body: unknown) => string;

function escapeText(text: string) {
  return text
    .split("&")
    .join("&amp;")
    .split("<")
    .join("&lt;")
    .split(">")
    .join("&gt;");
}

function toText(body: unknown) {
  if (typeof body === "string") {
    return body;
  }
  return JSON.stringify(body);
}

function toXmlContent(value: unknown): string {
  if (typeof value !== "object" || value === null) {
    return escapeText(String(value));
  }
  let xml = "";
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i++) {
    let tag = String(keys[i]);
    if (Array.isArray(value)) {
      tag = "item";
    }
    const child = (value as Record<string, unknown>)[String(keys[i])];
    xml += "<" + tag + ">" + toXmlContent(child) + "</" + tag + ">";
  }
  return xml;
}

const serializers: Record<string, Serializer> = {};
serializers["text/plain"] = toText;
serializers["text/html"] = (body) =>
  "<pre>" + escapeText(toText(body)) + "</pre>";
serializers["application/xml"] = (body) =>
  "<response>" + toXmlContent(body) + "</response>";

export function registerSerializer(type: string, serializer: Serializer) {
  serializers[type] = serializer;
}

export function send(
  request: IncomingMessage,
  response: ServerResponse,
  status: number,
  body: unknown,
) {
  const accept = String(request.headers.accept);
  const types = Object.keys(serializers);
  let type = "application/json";
  let serializer: Serializer = (data) => JSON.stringify(data);
  for (let i = 0; i < types.length; i++) {
    if (accept.includes(String(types[i]))) {
      type = String(types[i]);
      serializer = serializers[type] as Serializer;
      break;
    }
  }
  response.statusCode = status;
  response.setHeader("Content-Type", type);
  response.end(serializer(body));
}
