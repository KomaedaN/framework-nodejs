import type { ServerResponse } from "node:http";
import { gzipSync } from "node:zlib";
import { recordBody } from "./metrics";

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
  // Réponse déjà partie (téléchargement interrompu) : plus rien à modifier
  if (response.headersSent) {
    response.destroy();
    return;
  }
  const type = String(response.getHeader("Content-Type") ?? "application/json");
  const serializer = serializers[type] ?? toJson;
  response.statusCode = status;
  response.setHeader("Content-Type", type);
  // Un serializer renvoie undefined quand le handler ne retourne rien
  let data: string | Buffer = serializer(body) ?? "";
  const rawBytes = Buffer.byteLength(data);
  if (response.getHeader("Content-Encoding") === "gzip") {
    if (data.length < 1024) {
      response.removeHeader("Content-Encoding");
    } else {
      data = gzipSync(data);
    }
  }
  recordBody(rawBytes, Buffer.byteLength(data));
  response.end(data);
}
