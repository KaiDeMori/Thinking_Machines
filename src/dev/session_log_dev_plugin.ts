/**
 * The dev-only bridge that lets a browser session write its transcript to disk.
 *
 * The static client cannot touch the filesystem, so `otis.log_session()` POSTs the session's two
 * views to this middleware, which writes them into the log folder as a timestamped pair — one raw
 * stored-topic JSON, one rendered chat markdown. Both files share the timestamp prefix so they
 * stay paired, and the server (never the client) mints the name, so the request cannot steer the
 * path. It attaches only to the dev server (`apply: "serve"`), so nothing reaches the build.
 */

import type { IncomingMessage, ServerResponse } from "http";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import type { Plugin } from "vite";

import { session_log_route } from "./session_log_route";

const max_request_body_bytes = 32 * 1024 * 1024;

interface Session_log_body {
  raw: string;
  chat: string;
}

export function session_log_dev_plugin(log_directory: string): Plugin {
  return {
    name: "otis-session-log",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(session_log_route, (request: IncomingMessage, response: ServerResponse) => {
        if (request.method !== "POST") {
          send_json(response, 405, { ok: false, error: "Use POST." });
          return;
        }
        read_request_body(request)
          .then((body) => write_session_log_files(log_directory, body))
          .then((files) => send_json(response, 200, { ok: true, files }))
          .catch((error: unknown) =>
            send_json(response, 500, { ok: false, error: describe_error(error) }),
          );
      });
    },
  };
}

function read_request_body(request: IncomingMessage): Promise<Session_log_body> {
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
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Partial<Session_log_body>;
        if (typeof parsed.raw !== "string" || typeof parsed.chat !== "string") {
          reject(new Error("Body must be { raw: string, chat: string }."));
          return;
        }
        resolve({ raw: parsed.raw, chat: parsed.chat });
      } catch (error: unknown) {
        reject(new Error(describe_error(error)));
      }
    });
    request.on("error", reject);
  });
}

function write_session_log_files(log_directory: string, body: Session_log_body): string[] {
  mkdirSync(log_directory, { recursive: true });
  const timestamp = filesystem_safe_timestamp();
  const raw_path = join(log_directory, `${timestamp}_session.raw.json`);
  const chat_path = join(log_directory, `${timestamp}_session.chat.md`);
  writeFileSync(raw_path, body.raw, "utf8");
  writeFileSync(chat_path, body.chat, "utf8");
  return [raw_path, chat_path];
}

function filesystem_safe_timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function send_json(response: ServerResponse, status_code: number, payload: unknown): void {
  response.statusCode = status_code;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
}

function describe_error(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
