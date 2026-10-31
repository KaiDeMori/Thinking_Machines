import type { Message, Message_create_params } from "../anthropic/anthropic_types";
import { file_log_route } from "../dev/file_log_route";
import { append_log_entry_to_browser_store } from "./browser_log_store";

// Two transports carry the same entries: the file transport reaches the dev server's receiver and exists only there; the browser transport stores entries in the browser so a hosted build can export them.
const file_logging_enabled = true;
const browser_logging_enabled = true;
const default_log_key = "session";

// Where a string of the person or of Otis stood, the log holds this marker and nothing else of it.
const redaction_marker = "___redacted___";

// The field names whose string value the API or Otis's code defines rather than the person or Otis: ids, types, roles, tool names, the model and the request settings, the stop reason, a refusal's category, an input transformation's path and reason, the service tier, a server tool's error code, and a tool result's outcome and status. Conversation material keeps the strings under these field names.
const kept_field_names: ReadonlySet<string> = new Set([
  "type",
  "id",
  "tool_use_id",
  "role",
  "name",
  "model",
  "effort",
  "display",
  "prefix_mismatch_behavior",
  "ttl",
  "betas",
  "stop_reason",
  "category",
  "path",
  "reason",
  "service_tier",
  "error_code",
  "outcome",
  "status",
]);

// A tool's input and a tool result's record hold the text of the person or of Otis in any string, so below these field names no string is kept, whatever its own field name.
const fully_redacted_field_names: ReadonlySet<string> = new Set(["input", "record"]);

let current_log_key = default_log_key;

export function set_log_key(key: string): void {
  current_log_key = key.trim() || default_log_key;
}

// A section is conversation material, which reaches the log only through strip_personal_data, unless it is marked as holding no personal data, such as an error, a notice or a malformed stored value; a marked section is written as it is.
interface Log_section {
  title: string;
  body: unknown;
  holds_no_personal_data?: true;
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
  // The new user prompt is a conversation event, logged here once as it happens — so the re-sent history in the request never has to be logged to show that a prompt was sent.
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
  append_log_entry(`model ✗ · round ${parts.round}`, [
    { title: "error", body: describe_error(parts.error), holds_no_personal_data: true },
  ]);
}

export function log_tool_call(parts: { tool_name: string; input: unknown; result: unknown }): void {
  append_log_entry(`tool · ${parts.tool_name}`, [
    { title: "input", body: parts.input },
    { title: "result", body: parts.result },
  ]);
}

// The text and the parameters of a speech request; the audio that comes back is never logged.
export function log_speech_request(parts: { model: string; voice: string; input: string; instructions: string }): void {
  append_log_entry("speech request", [
    {
      title: "parameters",
      body: { model: parts.model, voice: parts.voice, input_characters: parts.input.length, instructions: parts.instructions },
      holds_no_personal_data: true,
    },
    { title: "input", body: parts.input },
  ]);
}

export function log_speech_failure(parts: { http_status: number | null; detail: string }): void {
  append_log_entry("speech request failed", [
    { title: "failure", body: { http_status: parts.http_status, detail: parts.detail }, holds_no_personal_data: true },
  ]);
}

export function log_onboarding_step(step: string): void {
  append_log_entry(`onboarding · reached step: ${step}`, []);
}

// The events of the version check before the first open of the personal data database: the version seen, and on a raised version the update notice shown, the Backup handed to the browser or its failure, and the open at the raised version. None of them holds personal data.
export function log_version_check_event(parts: { event: string; detail?: string }): void {
  append_log_entry(
    `version check · ${parts.event}`,
    parts.detail === undefined ? [] : [{ title: "detail", body: parts.detail, holds_no_personal_data: true }],
  );
}

export function log_thinking_visual_notice(parts: { world_id: string; detail: string }): void {
  append_log_entry(`visual · ${parts.world_id}`, [{ title: "notice", body: parts.detail, holds_no_personal_data: true }]);
}

export function log_unrecognised_preference(parts: { key: string; stored_value: string; default_value: string }): void {
  append_log_entry(`preference · ${parts.key}`, [
    { title: "unrecognised stored value", body: parts.stored_value, holds_no_personal_data: true },
    { title: "read as", body: parts.default_value, holds_no_personal_data: true },
  ]);
}

export function log_uncaught_error(parts: { source: string; detail: string }): void {
  append_log_entry(`uncaught · ${parts.source}`, [{ title: "detail", body: parts.detail, holds_no_personal_data: true }]);
}

// The log functions above write through here, so the strip stands between each of their sections and the transports.
function append_log_entry(header: string, sections: Log_section[]): void {
  const file_transport = file_transport_active();
  const browser_transport = browser_transport_active();
  if (!file_transport && !browser_transport) return;
  const written_sections = sections.map((section) =>
    section.holds_no_personal_data
      ? section
      : { title: section.title, body: strip_personal_data(section.body, section.title) },
  );
  const entry_text = format_log_entry(new Date().toISOString(), header, written_sections);
  if (file_transport) send_log_entry_to_file_receiver(current_log_key, entry_text);
  if (browser_transport) append_log_entry_to_browser_store(current_log_key, entry_text);
}

/**
 * Writes conversation material as its shape: objects keep their field names, arrays their items, and numbers, booleans and null their values. A string keeps its value under a kept field name and becomes the redaction marker anywhere else.
 * A section's body stands under the section's title, so the input section of a tool call is redacted like the input of a tool_use block.
 */
function strip_personal_data(value: unknown, field_name: string): unknown {
  if (fully_redacted_field_names.has(field_name)) return redact_every_string(value);
  if (typeof value === "string") return kept_field_names.has(field_name) ? value : redaction_marker;
  if (Array.isArray(value)) return value.map((item) => strip_personal_data(item, field_name));
  if (is_plain_object(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([name, field_value]) => [name, strip_personal_data(field_value, name)]),
    );
  }
  return value;
}

function redact_every_string(value: unknown): unknown {
  if (typeof value === "string") return redaction_marker;
  if (Array.isArray(value)) return value.map((item) => redact_every_string(item));
  if (is_plain_object(value)) {
    return Object.fromEntries(Object.entries(value).map(([name, field_value]) => [name, redact_every_string(field_value)]));
  }
  return value;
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
