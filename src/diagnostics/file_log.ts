import type { Message, Message_create_params } from "../anthropic/anthropic_types";
import { file_log_route } from "../dev/file_log_route";
import { append_log_entry_to_browser_store } from "./browser_log_store";

// Two transports carry the same entries: the file transport reaches the dev server's receiver and exists only there; the browser transport stores entries in the browser so a hosted build can export them.
const file_logging_enabled = true;
const browser_logging_enabled = true;
// De-duplication is unconditional — the log records each message once, verbatim, never the re-sent history. This flag governs only whether a logged envelope's content is shrunk: on, the system prompt becomes its line count and tool descriptions a marker; off keeps them verbatim. Only consulted while file logging is active.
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

// The last request envelope logged per conversation, so an unchanged system/tools set is not logged again.
const logged_envelopes = new Map<string, string>();

export function log_turn_start(parts: {
  label: string;
  intent_id?: string;
  model: string;
  reasoning_effort?: string;
  thinking_type?: string;
  user_prompt?: string;
}): void {
  const summary = [
    `intent=${parts.intent_id ?? "—"}`,
    `model=${parts.model}`,
    parts.reasoning_effort ? `effort=${parts.reasoning_effort}` : "",
    parts.thinking_type ? `thinking=${parts.thinking_type}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  // The new user prompt is a conversation event, logged here once as it happens — so the re-sent history in the request never has to be logged to capture it.
  const sections: Log_section[] =
    parts.user_prompt !== undefined ? [{ title: "user_prompt", body: parts.user_prompt }] : [];
  append_log_entry(`turn_start · ${parts.label} · ${summary}`, sections);
}

export function log_turn_outcome(detail: string): void {
  append_log_entry(`turn_outcome · ${detail}`, []);
}

// The turn path logs its conversation as events (the prompt at turn start, replies as responses, tool results as tool calls), so a request only needs to contribute its envelope — and only when it changed since the last one for this conversation. A single-shot call (no incremental flag) carries its own prompt in its messages and nothing logs it elsewhere, so it logs its whole request once.
export function log_model_request(parts: {
  round: number;
  request: Message_create_params;
  incremental?: boolean;
}): void {
  if (!parts.incremental) {
    append_log_entry(`model → · round ${parts.round}`, [{ title: "request", body: parts.request }]);
    return;
  }
  const { sections, envelope_json } = plan_request_envelope(
    logged_envelopes.get(current_log_key),
    parts.request,
  );
  logged_envelopes.set(current_log_key, envelope_json);
  if (sections.length === 0) return;
  append_log_entry(`model → · round ${parts.round}`, sections);
}

/**
 * Works out whether a request's envelope (everything but the messages) needs logging: it does only when it differs from the last one logged for this conversation, so an unchanged system/tools set is never rewritten.
 * Pure, so the change decision is testable without touching the log transport.
 */
export function plan_request_envelope(
  last_envelope_json: string | undefined,
  request: Message_create_params,
): { sections: Log_section[]; envelope_json: string } {
  const { messages: _messages, ...envelope } = request;
  const envelope_json = JSON.stringify(envelope);
  const sections: Log_section[] =
    envelope_json === last_envelope_json ? [] : [{ title: "request envelope", body: envelope }];
  return { sections, envelope_json };
}

export function log_model_response(parts: { round: number; message: Message }): void {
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

export function log_thinking_visual_notice(parts: { world_id: string; detail: string }): void {
  append_log_entry(`visual · ${parts.world_id}`, [{ title: "notice", body: parts.detail }]);
}

export function log_unrecognised_preference(parts: { key: string; stored_value: string; default_value: string }): void {
  append_log_entry(`preference · ${parts.key}`, [
    { title: "unrecognised stored value", body: parts.stored_value },
    { title: "read as", body: parts.default_value },
  ]);
}

export function log_uncaught_error(parts: { source: string; detail: string }): void {
  append_log_entry(`uncaught · ${parts.source}`, [{ title: "detail", body: parts.detail }]);
}

function append_log_entry(header: string, sections: Log_section[]): void {
  const file_transport = file_transport_active();
  const browser_transport = browser_transport_active();
  if (!file_transport && !browser_transport) return;
  const prepared = create_abbreviated_logs ? abbreviate_sections(sections) : sections;
  const entry_text = format_log_entry(new Date().toISOString(), header, prepared);
  if (file_transport) send_log_entry_to_file_receiver(current_log_key, entry_text);
  if (browser_transport) append_log_entry_to_browser_store(current_log_key, entry_text);
}

export function abbreviate_sections(sections: Log_section[]): Log_section[] {
  return sections.map((section) => ({ title: section.title, body: abbreviate_log_body(section.body) }));
}

/**
 * Shrinks the static envelope of a logged request: the system prompt down to its line count, and each tool definition's prose description down to a marker.
 * Only the top-level `system` and `tools` keys of a request-shaped object are touched, so responses, prompts, and message bodies — which carry neither key — pass through unchanged.
 */
export function abbreviate_log_body(body: unknown): unknown {
  if (!is_plain_object(body)) return body;
  const result: Record<string, unknown> = { ...body };
  if (typeof body.system === "string") {
    result.system = `[system prompt · ${line_count(body.system)} lines]`;
  } else if (Array.isArray(body.system)) {
    result.system = `[system prompt · ${system_block_array_line_count(body.system)} lines]`;
  }
  if (Array.isArray(body.tools)) {
    result.tools = body.tools.map(abbreviate_tool_definition);
  }
  if (Array.isArray(body.content)) {
    result.content = body.content.map(abbreviate_content_block);
  }
  return result;
}

function system_block_array_line_count(blocks: unknown[]): number {
  return blocks.reduce((total: number, block) => {
    if (!is_plain_object(block) || typeof block.text !== "string") return total;
    return total + line_count(block.text);
  }, 0);
}

function line_count(text: string): number {
  return text.split("\n").length;
}

function abbreviate_tool_definition(tool: unknown): unknown {
  if (!is_plain_object(tool) || typeof tool.description !== "string") return tool;
  return { ...tool, description: "[description removed in abbreviated log]" };
}

function abbreviate_content_block(block: unknown): unknown {
  if (!is_plain_object(block)) return block;
  if (block.type === "thinking" && typeof block.signature === "string") {
    return { ...block, signature: "[signature removed in abbreviated log]" };
  }
  if (block.type === "redacted_thinking" && typeof block.data === "string") {
    return { ...block, data: "[data removed in abbreviated log]" };
  }
  if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
    return { ...block, content: block.content.map(abbreviate_web_search_result) };
  }
  if (block.type === "code_execution_tool_result" && is_plain_object(block.content)) {
    return { ...block, content: abbreviate_code_execution_result(block.content) };
  }
  return block;
}

function abbreviate_web_search_result(result: unknown): unknown {
  if (!is_plain_object(result) || typeof result.encrypted_content !== "string") return result;
  return { ...result, encrypted_content: "[encrypted_content removed in abbreviated log]" };
}

function abbreviate_code_execution_result(result: Record<string, unknown>): unknown {
  if (typeof result.encrypted_stdout !== "string") return result;
  return { ...result, encrypted_stdout: "[encrypted_stdout removed in abbreviated log]" };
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

// Both transports are off under the test runner: nothing is POSTed and no browser database is touched during tests.
function file_transport_active(): boolean {
  return file_logging_enabled && import.meta.env.DEV && import.meta.env.MODE !== "test";
}

function browser_transport_active(): boolean {
  return browser_logging_enabled && import.meta.env.MODE !== "test";
}

function send_log_entry_to_file_receiver(key: string, text: string): void {
  // The receiver runs only under the dev server; a failed POST is expected and ignored.
  void fetch(file_log_route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, text }),
  }).catch(() => {});
}
