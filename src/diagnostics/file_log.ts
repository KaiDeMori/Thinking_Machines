import type Anthropic from "@anthropic-ai/sdk";

import { file_log_route } from "../dev/file_log_route";

// The master switch for the whole feature; set to false to turn all file logging off.
const file_logging_enabled = true;
// De-duplication is unconditional — the log records each message once, verbatim, never the re-sent
// history. This flag governs only whether a logged envelope's content is shrunk: on, the system
// prompt becomes its line count and tool descriptions a marker; off keeps them verbatim. Only
// consulted while file logging is active.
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

export interface Logged_request_progress {
  message_count: number;
  envelope_json?: string;
}

// Per topic, how much of its request has already been logged, so each turn logs only what is new.
const request_progress = new Map<string, Logged_request_progress>();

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

// The tool loop logs incrementally: each round records only the messages new since the last log for
// this topic, plus the envelope when it changed. A single-shot call (no incremental flag) has no
// accumulating history, so it logs its whole request once and leaves the topic's progress untouched.
export function log_model_request(parts: {
  round: number;
  request: Anthropic.MessageCreateParamsNonStreaming;
  incremental?: boolean;
}): void {
  if (!parts.incremental) {
    append_log_entry(`model → · round ${parts.round}`, [{ title: "request", body: parts.request }]);
    return;
  }
  const previous = request_progress.get(current_log_key) ?? { message_count: 0 };
  const { sections, progress } = plan_incremental_request(previous, parts.request);
  request_progress.set(current_log_key, progress);
  if (sections.length === 0) return;
  append_log_entry(`model → · round ${parts.round}`, sections);
}

/**
 * Given what a topic's log already holds, works out what a request adds: the envelope when it differs
 * from the last one logged, and only the messages appended since. Assistant messages are dropped —
 * they are the model's responses, logged once already — so only new user prompts and tool results
 * remain. Pure, so the increment logic is testable without touching the log transport.
 */
export function plan_incremental_request(
  progress: Logged_request_progress,
  request: Anthropic.MessageCreateParamsNonStreaming,
): { sections: Log_section[]; progress: Logged_request_progress } {
  const { messages, ...envelope } = request;
  const envelope_json = JSON.stringify(envelope);
  const sections: Log_section[] = [];
  if (envelope_json !== progress.envelope_json) {
    sections.push({ title: "request envelope", body: envelope });
  }
  const new_user_messages = messages
    .slice(progress.message_count)
    .filter((message) => message.role === "user");
  if (new_user_messages.length > 0) {
    sections.push({ title: "messages", body: new_user_messages });
  }
  return { sections, progress: { message_count: messages.length, envelope_json } };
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
 * Shrinks the static envelope of a logged request: the system prompt down to its line count, and
 * each tool definition's prose description down to a marker. Only the top-level `system` and `tools`
 * keys of a request-shaped object are touched, so responses, prompts, and message bodies — which
 * carry neither key — pass through unchanged.
 */
export function abbreviate_log_body(body: unknown): unknown {
  if (!is_plain_object(body)) return body;
  const result: Record<string, unknown> = { ...body };
  if (typeof body.system === "string") {
    result.system = `[system prompt · ${body.system.split("\n").length} lines]`;
  }
  if (Array.isArray(body.tools)) {
    result.tools = body.tools.map(abbreviate_tool_definition);
  }
  return result;
}

function abbreviate_tool_definition(tool: unknown): unknown {
  if (!is_plain_object(tool) || typeof tool.description !== "string") return tool;
  return { ...tool, description: "[description removed in abbreviated log]" };
}

function is_plain_object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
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
