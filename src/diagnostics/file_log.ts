import type Anthropic from "@anthropic-ai/sdk";

import { file_log_route } from "../dev/file_log_route";

// The master switch for the whole feature; set to false to turn all file logging off.
const file_logging_enabled = true;
// When on, the single log file collapses the static, repeated bulk — the system prompt, the tool
// definitions, and the thinking signatures — to short placeholders, leaving the real conversation
// content intact. Only consulted while file logging is active; set to false to log everything in full.
const create_abbreviated_logs = true;
const default_log_key = "session";

const abbreviated_placeholder_keys = new Set(["system", "signature"]);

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
 * Collapses the repeated, static-in-source parts of a logged request or response to short
 * placeholders that keep their identity and size, so a single file stays readable across many turns.
 * Every other value — user prompts, replies, tool inputs and results — passes through untouched.
 */
export function abbreviate_log_body(body: unknown): unknown {
  return abbreviate_value(body, null);
}

function abbreviate_value(value: unknown, key: string | null): unknown {
  if (typeof value === "string") {
    return key !== null && abbreviated_placeholder_keys.has(key) ? `[${key} · ${value.length} chars]` : value;
  }
  if (Array.isArray(value)) {
    return key === "tools" ? summarize_tool_definitions(value) : value.map((item) => abbreviate_value(item, null));
  }
  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [child_key, child_value] of Object.entries(value)) {
      result[child_key] = abbreviate_value(child_value, child_key);
    }
    return result;
  }
  return value;
}

function summarize_tool_definitions(tools: unknown[]): string {
  const names = tools.map((tool) =>
    tool !== null && typeof tool === "object" && "name" in tool ? String((tool as { name: unknown }).name) : "?",
  );
  return `${names.length} tools: ${names.join(", ")}`;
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
