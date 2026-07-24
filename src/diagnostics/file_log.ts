/**
 * Always-on, append-only file logging of what actually happens during a session.
 *
 * The console stream ([otis_log.ts]) is ephemeral and truncated; this records the full flight data
 * — the request and response of every model round, every tool call, turn boundaries, and onboarding
 * steps — to per-key files under the log folder, so a bug can be read back after the session closes.
 * The browser cannot write files, so each record is POSTed to the dev-server receiver
 * ([file_log_dev_plugin.ts]); nothing here works in a production build, and it is not meant to.
 *
 * One `const file_logging_enabled` gates the whole stream. Records carry an ambient key — the topic
 * id for a chat, or a fixed stem for onboarding and meet-Otis — set by the turn's orchestrator; the
 * receiver turns that key into one append-only file, so two topics never share a file and nothing is
 * ever overwritten.
 */

import type Anthropic from "@anthropic-ai/sdk";

import { file_log_route } from "../dev/file_log_route";

const file_logging_enabled = true;
const default_log_key = "session";

let current_log_key = default_log_key;

export function set_log_key(key: string): void {
  current_log_key = key.trim() || default_log_key;
}

interface Record_section {
  title: string;
  body: unknown;
}

export function log_turn_start(parts: {
  label: string;
  intent_id?: string;
  model: string;
  reasoning_effort?: string;
  thinking_type?: string;
}): void {
  const summary = [
    `intent=${parts.intent_id ?? "—"}`,
    `model=${parts.model}`,
    parts.reasoning_effort ? `effort=${parts.reasoning_effort}` : "",
    parts.thinking_type ? `thinking=${parts.thinking_type}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  append_record(`turn_start · ${parts.label} · ${summary}`, []);
}

export function log_turn_outcome(detail: string): void {
  append_record(`turn_outcome · ${detail}`, []);
}

export function log_model_request(parts: {
  round: number;
  request?: Anthropic.MessageCreateParamsNonStreaming;
  messages_tail?: Anthropic.MessageParam[];
}): void {
  const sections: Record_section[] =
    parts.request !== undefined
      ? [{ title: "request", body: parts.request }]
      : [{ title: "messages (appended this round)", body: parts.messages_tail ?? [] }];
  append_record(`model → · round ${parts.round}`, sections);
}

export function log_model_response(parts: { round: number; message: Anthropic.Message }): void {
  const { message } = parts;
  const usage = message.usage
    ? ` · in=${message.usage.input_tokens} out=${message.usage.output_tokens} tok`
    : "";
  append_record(`model ← · round ${parts.round} · stop_reason=${message.stop_reason}${usage}`, [
    { title: "response", body: message },
  ]);
}

export function log_model_error(parts: { round: number; error: unknown }): void {
  append_record(`model ✗ · round ${parts.round}`, [{ title: "error", body: describe_error(parts.error) }]);
}

export function log_tool_call(parts: { tool_name: string; input: unknown; result: unknown }): void {
  append_record(`tool · ${parts.tool_name}`, [
    { title: "input", body: parts.input },
    { title: "result", body: parts.result },
  ]);
}

export function log_onboarding_step(step: string): void {
  append_record(`onboarding · reached step: ${step}`, []);
}

function append_record(header: string, sections: Record_section[]): void {
  if (!logging_active()) return;
  const text = format_record(new Date().toISOString(), header, sections);
  send_record(current_log_key, text);
}

/**
 * Renders one record: a scannable header line, then each section's payload as a fenced block —
 * raw when it is already a string, pretty JSON otherwise. Pure, so the timestamp is injected.
 */
export function format_record(timestamp: string, header: string, sections: Record_section[]): string {
  const lines = [`## ${timestamp} · ${header}`];
  for (const section of sections) {
    lines.push("", `${section.title}:`);
    if (typeof section.body === "string") {
      lines.push(section.body);
    } else {
      lines.push("```json", stringify_body(section.body), "```");
    }
  }
  return lines.join("\n") + "\n\n";
}

function stringify_body(body: unknown): string {
  try {
    return JSON.stringify(body, null, 2) ?? String(body);
  } catch {
    return String(body);
  }
}

function describe_error(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function logging_active(): boolean {
  return file_logging_enabled && import.meta.env.DEV && import.meta.env.MODE !== "test";
}

function send_record(key: string, text: string): void {
  void fetch(file_log_route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, text }),
  }).catch(() => {
    // The receiver only exists while `npm run dev` runs; a failed POST is silently ignored.
  });
}
