import type { IncomingMessage, ServerResponse } from "http";
import { appendFileSync, mkdirSync } from "fs";
import { join } from "path";
import type { Plugin } from "vite";

import { file_log_route } from "./file_log_route";

const max_request_body_bytes = 32 * 1024 * 1024;
const fallback_key = "session";

interface File_log_body {
  key: string;
  text: string;
}

export function key_to_safe_filename_stem(raw_key: unknown): string {
  if (typeof raw_key !== "string") return fallback_key;
  const cleaned = raw_key.replace(/[^A-Za-z0-9._-]/g, "").replace(/\.{2,}/g, "");
  return cleaned.length > 0 ? cleaned : fallback_key;
}

export function file_log_dev_plugin(log_directory: string): Plugin {
  return {
    name: "otis-file-log",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(file_log_route, (request: IncomingMessage, response: ServerResponse) => {
        if (request.method !== "POST") {
          send_json(response, 405, { ok: false, error: "Use POST." });
          return;
        }
        read_request_body(request)
          .then((body) => append_file_log_record(log_directory, body))
          .then((file) => send_json(response, 200, { ok: true, file }))
          .catch((error: unknown) => send_json(response, 500, { ok: false, error: describe_error(error) }));
      });
    },
  };
}

function read_request_body(request: IncomingMessage): Promise<File_log_body> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let received_bytes = 0;
    request.on("data", (chunk: Buffer) => {
      received_bytes += chunk.length;
      if (received_bytes > max_request_body_bytes) {
        request.destroy();
        reject(new Error("Request body too large."));
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Partial<File_log_body>;
        if (typeof parsed.text !== "string") {
          reject(new Error("Body must be { key: string, text: string }."));
          return;
        }
        resolve({ key: key_to_safe_filename_stem(parsed.key), text: parsed.text });
      } catch (error: unknown) {
        reject(new Error(describe_error(error)));
      }
    });
    request.on("error", reject);
  });
}

function append_file_log_record(log_directory: string, body: File_log_body): string {
  mkdirSync(log_directory, { recursive: true });
  const path = join(log_directory, `${body.key}.log.md`);
  appendFileSync(path, body.text, "utf8");
  return path;
}

function send_json(response: ServerResponse, status_code: number, payload: unknown): void {
  response.statusCode = status_code;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
}

function describe_error(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
