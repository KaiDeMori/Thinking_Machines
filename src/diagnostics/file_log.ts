import type Anthropic from "@anthropic-ai/sdk";

import { file_log_route } from "../dev/file_log_route";

// The master switch for the whole feature; set to false to turn all file logging off.
const file_logging_enabled = true;
// Routes logging through the abbreviated path, which for now passes everything through unchanged, so
// the file is still the full log. Specific parts get replaced there one at a time. Only consulted
// while file logging is active.
const create_abbreviated_logs = true;
const default_log_key = "session";

let current_log_key = default_log_key;

export function set_log_key(key: string): void {
  current_log_key = key.trim() || default_log_key;
}

interface Log_section {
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
  append_log_entry(`turn_start · ${parts.label} · ${summary}`, []);
}

export function log_turn_outcome(detail: string): void {
  append_log_entry(`turn_outcome · ${detail}`, []);
}

export function log_model_request(parts: {
  round: number;
  request?: Anthropic.MessageCreateParamsNonStreaming;
  messages_tail?: Anthropic.MessageParam[];
}): void {
  const sections: Log_section[] =
    parts.request !== undefined
      ? [{ title: "request", body: parts.request }]
      : [{ title: "messages (appended this round)", body: parts.messages_tail ?? [] }];
  append_log_entry(`model → · round ${parts.round}`, sections);
}

export function log_model_response(parts: { round: number; message: Anthropic.Message }): void {
  const { message } = parts;
  const usage = message.usage
    ? ` · in=${message.usage.input_tokens} out=${message.usage.output_tokens} tok`
    : "";
  append_log_entry(`model ← · round ${parts.round} · stop_reason=${message.stop_reason}${usage}`, [
    { title: "response", body: message },
  ]);
}

export function log_model_error(parts: { round: number; error: unknown }): void {
  append_log_entry(`model ✗ · round ${parts.round}`, [{ title: "error", body: describe_error(parts.error) }]);
}

export function log_tool_call(parts: { tool_name: string; input: unknown; result: unknown }): void {
  append_log_entry(`tool · ${parts.tool_name}`, [
    { title: "input", body: parts.input },
    { title: "result", body: parts.result },
  ]);
}

export function log_onboarding_step(step: string): void {
  append_log_entry(`onboarding · reached step: ${step}`, []);
}

function append_log_entry(header: string, sections: Log_section[]): void {
  if (!logging_active()) return;
  const prepared = create_abbreviated_logs ? abbreviate_sections(sections) : sections;
  send_log_entry(current_log_key, format_log_entry(new Date().toISOString(), header, prepared));
}

export function abbreviate_sections(sections: Log_section[]): Log_section[] {
  return sections.map((section) => ({ title: section.title, body: abbreviate_log_body(section.body) }));
}

/**
 * The seam where the abbreviated log path will replace specific parts of a logged request or
 * response. It passes everything through unchanged for now; each part is handled here on purpose,
 * one at a time.
 */
export function abbreviate_log_body(body: unknown): unknown {
  return body;
}

// The timestamp is passed in rather than read here, to keep this pure and testable.
export function format_log_entry(timestamp: string, header: string, sections: Log_section[]): string {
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

// Off under the test runner so nothing is POSTed during vitest.
function logging_active(): boolean {
  return file_logging_enabled && import.meta.env.DEV && import.meta.env.MODE !== "test";
}

function send_log_entry(key: string, text: string): void {
  // The receiver runs only under the dev server; a failed POST is expected and ignored.
  void fetch(file_log_route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, text }),
  }).catch(() => {});
}
