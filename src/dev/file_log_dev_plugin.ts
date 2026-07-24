/**
 * The dev-only bridge that lets a browser session append its actions to disk.
 *
 * The static client cannot touch the filesystem, so the file-log helper POSTs each record — a
 * turn boundary, a model exchange, a tool call, an onboarding step — to this middleware, which
 * appends it to a per-key file in the log folder. The client supplies only a key as data; the
 * server (never the client) sanitises it and mints the path, so the request cannot steer the
 * write outside the log folder.
 *
 * The whole filesystem vocabulary here is two calls — `mkdirSync` (recursive) and `appendFileSync`.
 * Neither can overwrite: append creates the file if absent and extends it if present, so a record
 * can never clobber another topic's log. It attaches only to the dev server (`apply: "serve"`), so
 * nothing reaches the build.
 */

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

/**
 * Reduces a client-supplied key to a safe filename stem: only word characters, dot, and dash
 * survive, and a key that empties out (or was only path-steering characters) falls back to a fixed
 * stem. A UUID passes through unchanged; `..`, `/`, and `\` cannot survive, so the path stays in
 * the log folder.
 */
export function sanitize_key(raw_key: unknown): string {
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
        resolve({ key: sanitize_key(parsed.key), text: parsed.text });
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
