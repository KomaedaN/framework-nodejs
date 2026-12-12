import type { ServerResponse } from "node:http";
import { gzipSync } from "node:zlib";

export type Serializer = (body: unknown) => string;

const toJson: Serializer = (body) => JSON.stringify(body);
const serializers: Record<string, Serializer> = {};

export function registerSerializer(type: string, serializer: Serializer) {
  serializers[type] = serializer;
}

export function send(response: ServerResponse, status: number, body: unknown) {
  if (response.writableEnded) {
    return;
  }
  const type = String(response.getHeader("Content-Type") ?? "application/json");
  const serializer = serializers[type] ?? toJson;
  response.statusCode = status;
  response.setHeader("Content-Type", type);
  let data: string | Buffer = serializer(body);
  if (response.getHeader("Content-Encoding") === "gzip") {
    if (data.length < 1024) {
      response.removeHeader("Content-Encoding");
    } else {
      data = gzipSync(data);
    }
  }
  response.end(data);
}
