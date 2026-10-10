import "fake-indexeddb/auto";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import { expectTypeOf, type Mock, type MockInstance } from "vitest";

import type { Navigate } from "@src/app_router";
import {
  create_anthropic_client,
  drive_tool_loop,
  fetch_available_models,
  interpret_single_shot_reply,
  request_otis_reply,
  run_otis_tool_turn,
  verify_api_key_connection,
  type Message_creator,
  type Otis_reply_outcome,
  type Tool_dispatch,
} from "@src/anthropic/anthropic_client_seam";
import {
  auxiliary_model,
  code_execution_native_tools,
  get_remembered_anthropic_models,
  missing_configured_model_ids,
  online_native_tools,
  otis_conversation_thinking_config,
  otis_model,
  otis_model_max_tokens,
  otis_reasoning_effort,
  otis_thinking_config,
  otis_thinking_display,
  otis_thinking_type,
  remember_anthropic_models,
  selectable_otis_model_ids,
  selectable_reasoning_efforts,
  thinking_prefix_mismatch_behavior,
  type Auxiliary_model_id,
  type Model_id,
  type Online_model_id,
  type Otis_reasoning_effort,
} from "@src/anthropic/anthropic_models";
import type {
  Cache_control,
  Message,
  Message_create_params,
  Message_param,
  Output_config,
  Refusal_stop_details,
  Stop_reason,
  Text_block_param,
  Tool,
  Tool_use_block,
  Usage,
} from "@src/anthropic/anthropic_types";
import {
  anthropic_API_key_length,
  anthropic_API_key_prefix,
  check_API_key_input,
  type API_key_check,
} from "@src/anthropic/api_key_format";
import {
  build_call_model_request,
  call_model,
  type Call_model_options,
  type Call_model_outcome,
} from "@src/anthropic/call_model";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { classify_model_response, classify_request_failure } from "@src/anthropic/model_response_outcome";
import { record_model_usage } from "@src/anthropic/record_model_usage";
import { request_side_call, type Side_call_options } from "@src/anthropic/side_call";
import {
  aggregate_usage_records,
  build_usage_report,
  cache_creation_1h_multiplier,
  cache_creation_5m_multiplier,
  cache_read_multiplier,
  compute_record_cost,
  weighted_cache_creation_tokens,
} from "@src/anthropic/usage_analysis";
import { build_backup_archive, parse_backup_archive } from "@src/backup/backup_archive";
import { read_all_object_stores, read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { request_sort_proposal } from "@src/conversation_history/sort_proposal";
import { install_model_listing_console_helper } from "@src/dev/model_listing_console_helper";
import { install_otis_console } from "@src/dev/otis_console";
import { install_usage_report_console_helper } from "@src/dev/usage_report_console_helper";
import { read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { apply_font } from "@src/fonts/font_application";
import { install_submit_shortcuts } from "@src/input_shortcuts";
import { current_UI_strings, UI_strings_for_locale } from "@src/localisation/current_UI_strings";
import { install_model_selection_hotkey, model_selection_section_id } from "@src/model_selection_hotkey";
import { render_conversation_page } from "@src/pages/conversation_page";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import { create_prompt_box } from "@src/pages/prompt_box";
import { begin_new_conversation_session } from "@src/pages/conversation_session";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  compose_new_user_message,
  registered_conversation_turn,
  replayed_prefix_from_turns,
  start_conversation_turn,
  type Conversation_turn_result,
  type Prompt_document,
} from "@src/otis/conversation_turn";
import { assemble_otis_prompt, type Otis_prompt_input } from "@src/otis/otis_prompt_assembler";
import { find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import {
  build_online_coupled_bundle,
  find_realm_body,
  read_realm_tool_name,
  realm_registry,
  realm_tool_bundle,
  split_online_realm,
  type Realm_entry,
} from "@src/otis/realm_tools";
import {
  is_recall_message,
} from "@src/otis/recall_message";
import { run_otis_turn, type Run_otis_turn_options } from "@src/otis/run_otis_turn";
import { run_ruse_generator_flow, type Ruse_generator_outcome } from "@src/otis/ruse_generator_flow";
import {
  compose_tool_bundles,
  type Tool_bundle,
} from "@src/otis/tool_composition";
import { document_titles_of_transcript, reply_text_of_transcript } from "@src/otis/transcript_text";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import {
  create_conversation,
  read_conversation_by_id,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { write_person_information } from "@src/storage/person_information_store";
import { language_storage_key, write_code_font, write_language } from "@src/storage/preference_store";
import {
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  cache_enabled_storage_key,
  cache_TTL_storage_key,
  model_selection_revealed_storage_key,
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
  read_API_key_removal_flag,
  read_cache_enabled,
  read_cache_TTL,
  read_model_selection_revealed,
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_cache_enabled,
  write_cache_TTL,
  write_model_selection_revealed,
  write_selected_otis_model,
  write_selected_reasoning_effort,
  write_stored_api_key,
  type Cache_TTL,
} from "@src/storage/technical_config_storage";
import {
  append_usage_record,
  read_usage_records,
  usage_records_storage_key,
  type Usage_record,
} from "@src/storage/usage_records_store";
import { build_thinking_visual_context } from "@src/thinking_visuals/thinking_visual_content";
import { fixed_action_slot } from "@src/ui/fixed_actions";

interface Wire_request {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
}

type Scripted_answer = (request: Wire_request) => Response | Promise<Response>;

// Everything the stubbed SDK transport sees and answers lives here, hoisted so the module mock below can reach it.
const sdk_transport = vi.hoisted(() => ({
  constructions: [] as Record<string, unknown>[],
  requests: [] as Wire_request[],
  answers: [] as Scripted_answer[],
  unscripted_urls: [] as string[],
}));

// A shared event list lets a test assert the order in which functions of different modules run.
const call_trace = vi.hoisted(() => {
  const events: string[] = [];
  return {
    events,
    traced<Parameters_type extends unknown[], Result_type>(
      name: string,
      implementation: (...parts: Parameters_type) => Result_type,
    ): (...parts: Parameters_type) => Result_type {
      return (...parts) => {
        events.push(name);
        return implementation(...parts);
      };
    },
  };
});

const composed_bundle_sets = vi.hoisted(() => [] as Tool_bundle[][]);

// The real SDK stays in place, so URLs, headers, bodies and error classes are the SDK's own. Only the transport is replaced, and retries are off so a scripted failure resolves at once.
vi.mock("@anthropic-ai/sdk", async (import_original) => {
  const original = await import_original<typeof import("@anthropic-ai/sdk")>();
  const Original_client = original.default;
  async function test_fetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const request: Wire_request = {
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    };
    sdk_transport.requests.push(request);
    const answer = sdk_transport.answers.shift();
    if (!answer) {
      sdk_transport.unscripted_urls.push(url);
      throw new Error(`no scripted answer for ${url}`);
    }
    return answer(request);
  }
  class Client_with_test_transport extends Original_client {
    constructor(options?: ConstructorParameters<typeof Original_client>[0]) {
      sdk_transport.constructions.push({ ...options });
      super({ ...options, maxRetries: 0, fetch: test_fetch });
    }
  }
  return { ...original, default: Client_with_test_transport };
});

vi.mock("@src/diagnostics/file_log", async (import_original) => {
  const original = await import_original<typeof import("@src/diagnostics/file_log")>();
  return {
    ...original,
    log_model_response: call_trace.traced("log_model_response", original.log_model_response),
    log_model_error: call_trace.traced("log_model_error", original.log_model_error),
  };
});

vi.mock("@src/anthropic/record_model_usage", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/record_model_usage")>();
  return { ...original, record_model_usage: call_trace.traced("record_model_usage", original.record_model_usage) };
});

vi.mock("@src/anthropic/confirmed_invalid_API_key", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/confirmed_invalid_API_key")>();
  return {
    ...original,
    remove_confirmed_invalid_API_key: call_trace.traced(
      "remove_confirmed_invalid_API_key",
      original.remove_confirmed_invalid_API_key,
    ),
  };
});

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    create_anthropic_client: call_trace.traced("create_anthropic_client", original.create_anthropic_client),
    describe_request_failure: call_trace.traced("describe_request_failure", original.describe_request_failure),
  };
});

vi.mock("@src/anthropic/model_response_outcome", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/model_response_outcome")>();
  return {
    ...original,
    classify_model_response: call_trace.traced("classify_model_response", original.classify_model_response),
  };
});

vi.mock("@src/anthropic/anthropic_models", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_models")>();
  return { ...original, otis_thinking_config: vi.fn(original.otis_thinking_config) };
});

vi.mock("@src/otis/tool_composition", async (import_original) => {
  const original = await import_original<typeof import("@src/otis/tool_composition")>();
  return {
    ...original,
    compose_tool_bundles: (bundles: Tool_bundle[]) => {
      composed_bundle_sets.push(bundles);
      return original.compose_tool_bundles(bundles);
    },
  };
});

const source_texts = import.meta.glob<string>("../../src/**/*.ts", { query: "?raw", import: "default", eager: true });

// Read from disk because the test runner replaces an imported stylesheet with an empty string.
const technical_config_stylesheet = readFileSync(join(import.meta.dirname, "../../src/styles/technical_config_page.css"), "utf8");

interface Wire_system_block {
  type: string;
  text: string;
  cache_control?: Record<string, unknown>;
}

interface Wire_tool {
  name: string;
  type?: string;
  description?: string;
  strict?: boolean;
  input_schema?: Record<string, unknown>;
  allowed_callers?: string[];
}

interface Wire_body {
  model: string;
  max_tokens: number;
  messages: Message_param[];
  system?: Wire_system_block[];
  tools?: Wire_tool[];
  thinking?: Record<string, unknown>;
  output_config?: Record<string, unknown>;
  cache_control?: Record<string, unknown>;
  stream?: boolean;
}

interface Message_parts {
  id?: string;
  model?: string;
  content?: unknown[];
  stop_reason?: Stop_reason;
  stop_details?: Refusal_stop_details;
  usage?: Partial<Usage>;
  input_transformations?: { type: string; path: string; reason: string }[];
}

interface Scripted_creator {
  create_message: Message_creator;
  calls: Message_param[][];
}

interface Converse_parts {
  conversation_id: string;
  user_prompt?: string;
  documents?: Prompt_document[];
  intent_id?: Intent_id;
  answers?: Scripted_answer[];
  API_key?: string;
}

interface Technical_config_view {
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
  field: HTMLTextAreaElement;
  test_button: HTMLButtonElement;
  outcome_line: HTMLElement;
  cache_select: HTMLSelectElement;
  model_section: HTMLElement;
  otis_model_select: HTMLSelectElement;
  reasoning_effort_select: HTMLSelectElement;
}

interface Meet_otis_view {
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
  prompt_input: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  composer: HTMLElement;
  status_line: HTMLElement;
}

interface Conversation_view {
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
}

// A page renders through IndexedDB and a machine that runs other work at the same time can be slow, so waits and tests get a generous ceiling. A passing test never waits for it.
vi.setConfig({ testTimeout: 30_000 });

function wait_until<Result_type>(assertion: () => Result_type | Promise<Result_type>): Promise<Result_type> {
  return vi.waitFor(assertion, { timeout: 15_000, interval: 25 });
}

let console_log_spy: MockInstance<typeof console.log>;
let console_warn_spy: MockInstance<typeof console.warn>;
let console_table_spy: MockInstance<typeof console.table>;
let alert_spy: MockInstance<typeof window.alert>;

const mounted_elements: HTMLElement[] = [];
let conversation_counter = 0;

const unexpected_dispatch: Tool_dispatch = async () => {
  throw new Error("no tool was expected to be dispatched");
};

const accepting_dispatch: Tool_dispatch = async () => ({ text: "A tool result.", is_error: false });

function well_formed_API_key(marker: string): string {
  return anthropic_API_key_prefix + marker.padEnd(anthropic_API_key_length - anthropic_API_key_prefix.length, "x");
}

const person_API_key = well_formed_API_key("person");
const other_person_API_key = well_formed_API_key("other");

function otis_console(): Record<string, (...parts: unknown[]) => unknown> {
  return (window as unknown as { otis: Record<string, (...parts: unknown[]) => unknown> }).otis;
}

function api_error_of(status: number, error_type = "api_error"): InstanceType<typeof Anthropic.APIError> {
  return Anthropic.APIError.generate(
    status,
    { type: "error", error: { type: error_type, message: `Generated failure ${status}.` } },
    undefined,
    new Headers({ "request-id": "req_generated" }),
  );
}

function custom_tool_of(name: string): Tool {
  return {
    name,
    description: `The test tool ${name}.`,
    strict: true,
    input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },
  };
}

function selectable_model_other_than(...excluded: string[]): Online_model_id {
  const found = selectable_otis_model_ids.find((model_id) => !excluded.includes(model_id));
  if (!found) throw new Error("every selectable model is excluded");
  return found;
}

const alternative_model = selectable_model_other_than(otis_model);
const second_alternative_model = selectable_model_other_than(otis_model, alternative_model);

function selectable_effort_other_than(excluded: string): Otis_reasoning_effort {
  const found = selectable_reasoning_efforts.find((effort) => effort !== excluded);
  if (!found) throw new Error("every selectable effort is excluded");
  return found;
}

function queue_answers(...answers: Scripted_answer[]): void {
  sdk_transport.answers.push(...answers);
}

function JSON_response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function usage_of(overrides: Partial<Usage> = {}): Usage {
  return {
    cache_creation: null,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
    fallback_credit: null,
    inference_geo: null,
    input_tokens: 10,
    iterations: null,
    output_tokens: 5,
    output_tokens_details: null,
    server_tool_use: null,
    service_tier: null,
    speed: null,
    ...overrides,
  };
}

function text_block(text: string): { type: "text"; text: string; citations: null } {
  return { type: "text", text, citations: null };
}

function tool_use_block(id: string, name: string, input: unknown = {}): Tool_use_block {
  return { type: "tool_use", id, name, input };
}

function refusal_details_of(parts: {
  category: NonNullable<Refusal_stop_details["category"]>;
  explanation: string;
}): Refusal_stop_details {
  return {
    type: "refusal",
    category: parts.category,
    explanation: parts.explanation,
    fallback_credit_token: null,
    fallback_has_prefill_claim: null,
    recommended_model: null,
  };
}

function message_of(parts: Message_parts = {}): Message {
  return {
    id: parts.id ?? "msg_default",
    container: null,
    content: (parts.content ?? [text_block("A reply.")]) as Message["content"],
    context_management: null,
    diagnostics: null,
    model: parts.model ?? otis_model,
    role: "assistant",
    stop_details: parts.stop_details ?? null,
    stop_reason: parts.stop_reason ?? "end_turn",
    stop_sequence: null,
    type: "message",
    usage: usage_of(parts.usage),
    ...(parts.input_transformations ? { input_transformations: parts.input_transformations } : {}),
  };
}

function user_message(text: string): Message_param {
  return { role: "user", content: text };
}

function plain_request(): Message_create_params {
  return { model: auxiliary_model, max_tokens: 100, messages: [user_message("Say something.")] };
}

function answer_message(parts: Message_parts = {}): Scripted_answer {
  return () => JSON_response(message_of(parts));
}

function answer_error(status: number, error_type = "api_error"): Scripted_answer {
  return () =>
    JSON_response(
      { type: "error", error: { type: error_type, message: `Scripted failure ${status}.` }, request_id: "req_body" },
      status,
      { "request-id": "req_header" },
    );
}

function answer_connection_failure(): Scripted_answer {
  return () => {
    throw new TypeError("Failed to fetch");
  };
}

function model_info_of(model_id: string): Record<string, unknown> {
  return {
    type: "model",
    id: model_id,
    display_name: `Display name of ${model_id}`,
    created_at: "2026-01-01T00:00:00Z",
    max_input_tokens: 1_000_000,
    max_tokens: 128_000,
  };
}

function answer_models(...model_ids: string[]): Scripted_answer {
  return () =>
    JSON_response({
      data: model_ids.map(model_info_of),
      has_more: false,
      first_id: model_ids[0] ?? null,
      last_id: model_ids[model_ids.length - 1] ?? null,
    });
}

function message_requests(): Wire_request[] {
  return sdk_transport.requests.filter((request) => new URL(request.url).pathname === "/v1/messages");
}

function sent_request(index = 0): Wire_request {
  const request = sdk_transport.requests[index];
  if (!request) throw new Error(`no request was sent at position ${index}`);
  return request;
}

function sent_message_body(index = 0): Wire_body {
  const request = message_requests()[index];
  if (!request) throw new Error(`no message request was sent at position ${index}`);
  return request.body as Wire_body;
}

function ready_reply(outcome: Otis_reply_outcome): Extract<Otis_reply_outcome, { status: "reply_ready" }> {
  if (outcome.status !== "reply_ready") throw new Error(`expected a ready reply, got ${outcome.status}`);
  return outcome;
}

function scripted_creator(messages: Message[], options: { repeat_last?: boolean } = {}): Scripted_creator {
  const calls: Message_param[][] = [];
  const remaining = [...messages];
  const create_message: Message_creator = async (conversation) => {
    calls.push([...conversation]);
    const next = remaining.length > 1 || !options.repeat_last ? remaining.shift() : remaining[0];
    if (!next) throw new Error("the scripted creator has no message left");
    return next;
  };
  return { create_message, calls };
}

function text_of_message(message: Message_param): string {
  if (typeof message.content === "string") return message.content;
  return message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n");
}

function tool_names_of(body: Wire_body): string[] {
  return (body.tools ?? []).map((tool) => tool.name);
}

function custom_tools_of(body: Wire_body): Wire_tool[] {
  return (body.tools ?? []).filter((tool) => tool.input_schema !== undefined);
}

function usage_lines(): string[] {
  return console_log_spy.mock.calls.flatMap((call) =>
    typeof call[0] === "string" && call[0].startsWith("[usage]") ? [call[0]] : [],
  );
}

function usage_record_of(
  parts: { model?: string; conversation_id?: string; usage?: Partial<Usage> } = {},
): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "test",
    ...(parts.conversation_id === undefined ? {} : { conversation_id: parts.conversation_id }),
    round: 0,
    model: parts.model ?? priced_model_id,
    message_id: "msg_record",
    usage: usage_of({ input_tokens: 0, output_tokens: 0, ...parts.usage }),
  };
}

function find_priced_model_id(): string {
  const found = [auxiliary_model, ...selectable_otis_model_ids].find(
    (model_id) => compute_record_cost(usage_record_of({ model: model_id })).priced,
  );
  if (!found) throw new Error("no model of the app has a price");
  return found;
}

const priced_model_id = find_priced_model_id();

function input_price_per_million(model_id: string): number {
  const cost = compute_record_cost(usage_record_of({ model: model_id, usage: { input_tokens: 1_000_000 } }));
  if (!cost.priced) throw new Error(`${model_id} has no price`);
  return cost.actual_input_usd;
}

function output_price_per_million(model_id: string): number {
  const cost = compute_record_cost(usage_record_of({ model: model_id, usage: { output_tokens: 1_000_000 } }));
  if (!cost.priced) throw new Error(`${model_id} has no price`);
  return cost.output_usd;
}

function stored_conversation_of(conversation_id: string): Stored_conversation {
  return {
    conversation_id,
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: render_conversation_opening(),
    turns: [],
  };
}

function prompt_input_of(overrides: Partial<Otis_prompt_input> = {}): Otis_prompt_input {
  return {
    prose_layers: { character: "A test persona.", intent: "A test intent.", notebook_stance: "A test stance." },
    language_hint: null,
    conversation: [user_message("Hello.")],
    model: otis_model,
    max_tokens: otis_model_max_tokens,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
    cache_enabled: true,
    cache_TTL: "1h",
    tools: [],
    ...overrides,
  };
}

function run_otis_turn_options_of(overrides: Partial<Run_otis_turn_options> = {}): Run_otis_turn_options {
  return {
    api_key: person_API_key,
    prose_layers: { character: "A test persona.", intent: "A test intent.", notebook_stance: "A test stance." },
    language_hint: null,
    conversation_opening: [render_conversation_opening()],
    recall_message: null,
    replayed_turns: [],
    new_user_message: user_message("Hello."),
    tool_bundles: [],
    model: otis_model,
    max_tokens: otis_model_max_tokens,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
    ...overrides,
  };
}

function mount_point_for_test(): HTMLElement {
  const element = document.createElement("div");
  document.body.append(element);
  mounted_elements.push(element);
  return element;
}

function query_required<Element_type extends Element>(root: ParentNode, selector: string): Element_type {
  const element = root.querySelector<Element_type>(selector);
  if (!element) throw new Error(`no element matches ${selector}`);
  return element;
}

function enter_text(field: HTMLTextAreaElement, text: string): void {
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function press_key(target: EventTarget, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

const model_selection_hotkey_init: KeyboardEventInit = { code: "KeyL", ctrlKey: true, shiftKey: true };

function clear_fixed_actions(): void {
  for (const position of ["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const) {
    fixed_action_slot(position).replaceChildren();
  }
}

async function delete_all_databases(): Promise<void> {
  for (const database of await indexedDB.databases()) {
    const name = database.name;
    if (name === undefined) continue;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  }
}

function next_conversation_id(): string {
  conversation_counter += 1;
  return `conversation_${conversation_counter}`;
}

async function store_conversation(conversation_id: string, intent_id: Intent_id = "discuss"): Promise<void> {
  await create_conversation({ conversation_id, intent_id, conversation_opening: render_conversation_opening() });
}

async function stored_turns_of(conversation_id: string): Promise<Stored_turn[]> {
  return (await read_conversation_by_id(conversation_id))?.turns ?? [];
}

async function converse(parts: Converse_parts): Promise<Conversation_turn_result> {
  const intent_id = parts.intent_id ?? "discuss";
  const intent = find_intent_by_id(intent_id);
  if (!intent) throw new Error(`no intent named ${intent_id}`);
  if ((await read_conversation_by_id(parts.conversation_id)) === null) {
    await store_conversation(parts.conversation_id, intent_id);
  }
  queue_answers(...(parts.answers ?? [answer_message()]));
  start_conversation_turn({
    api_key: parts.API_key ?? person_API_key,
    conversation_id: parts.conversation_id,
    intent,
    user_prompt: parts.user_prompt ?? "A question.",
    documents: parts.documents ?? [],
  });
  const registered = registered_conversation_turn(parts.conversation_id);
  if (!registered) throw new Error("the conversation turn was not registered");
  return registered.result;
}

async function render_technical_config(): Promise<Technical_config_view> {
  const mount_point = mount_point_for_test();
  const navigate = vi.fn<Navigate>();
  render_technical_config_page(mount_point, navigate);
  await wait_until(() => {
    expect(mount_point.querySelector("#anthropic_api_key_input")).not.toBeNull();
  });
  return {
    mount_point,
    navigate,
    field: query_required<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input"),
    test_button: query_required<HTMLButtonElement>(mount_point, "button[data-submit-shortcut]"),
    outcome_line: query_required<HTMLElement>(mount_point, "#anthropic_api_key_input ~ p"),
    cache_select: query_required<HTMLSelectElement>(mount_point, "#cache_config_select"),
    model_section: query_required<HTMLElement>(mount_point, `#${model_selection_section_id}`),
    otis_model_select: query_required<HTMLSelectElement>(mount_point, "#otis_model_select"),
    reasoning_effort_select: query_required<HTMLSelectElement>(mount_point, "#reasoning_effort_select"),
  };
}

function choose_option(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

async function open_meet_otis(navigate: Mock<Navigate> = vi.fn<Navigate>()): Promise<Meet_otis_view> {
  const mount_point = mount_point_for_test();
  render_meet_otis_step(mount_point, navigate);
  await wait_until(() => {
    expect(mount_point.querySelector("textarea")).not.toBeNull();
  });
  const prompt_input = query_required<HTMLTextAreaElement>(mount_point, "textarea");
  const composer = prompt_input.parentElement;
  if (!composer) throw new Error("the prompt input has no composer");
  return {
    mount_point,
    navigate,
    prompt_input,
    send_button: query_required<HTMLButtonElement>(mount_point, "button[data-send-shortcut]"),
    composer,
    status_line: query_required<HTMLElement>(mount_point, ".otis-reply + p"),
  };
}

async function send_meet_otis_message(
  parts: { text?: string; answers?: Scripted_answer[]; navigate?: Mock<Navigate> } = {},
): Promise<Meet_otis_view> {
  queue_answers(...(parts.answers ?? [answer_message()]));
  const view = await open_meet_otis(parts.navigate);
  enter_text(view.prompt_input, parts.text ?? "Hello there.");
  view.send_button.click();
  await wait_until(() => {
    expect(view.composer.hidden).toBe(false);
  });
  return view;
}

async function open_conversation_page(
  conversation_id: string,
  navigate: Mock<Navigate> = vi.fn<Navigate>(),
): Promise<Conversation_view> {
  set_active_conversation_id(conversation_id);
  const mount_point = mount_point_for_test();
  render_conversation_page(mount_point, navigate);
  await wait_until(() => {
    expect(mount_point.querySelector(".prompt-box")).not.toBeNull();
  });
  return { mount_point, navigate };
}

// The reply to reveal is read from storage while the page is still settling, so a click before the page says it is ready would find nothing to reveal.
async function reveal_reply(view: Conversation_view): Promise<void> {
  await wait_until(() => {
    expect(view.mount_point.querySelector("[data-waiting-kind=\"ready\"]")).not.toBeNull();
  });
  query_required<HTMLButtonElement>(document, ".fixed-action-reveal").click();
  await wait_until(() => {
    expect(view.mount_point.querySelector(".otis-reply")?.innerHTML).not.toBe("");
  });
}

function source_files_matching(pattern: RegExp): string[] {
  return Object.entries(source_texts)
    .filter(([, text]) => pattern.test(text))
    .map(([path]) => path.replace("../../", ""))
    .sort();
}

beforeAll(() => {
  install_model_selection_hotkey();
  install_submit_shortcuts();
  install_otis_console();
  install_model_listing_console_helper();
  install_usage_report_console_helper();
});

beforeEach(async () => {
  localStorage.clear();
  await delete_all_databases();
  sdk_transport.constructions.length = 0;
  sdk_transport.requests.length = 0;
  sdk_transport.answers.length = 0;
  sdk_transport.unscripted_urls.length = 0;
  call_trace.events.length = 0;
  composed_bundle_sets.length = 0;
  remember_anthropic_models([]);
  vi.clearAllMocks();
  vi.mocked(otis_thinking_config).mockReset();
  vi.stubEnv("DEV", false);
  alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  console_log_spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
  console_warn_spy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  console_table_spy = vi.spyOn(console, "table").mockImplementation(() => undefined);
  clear_fixed_actions();
});

afterEach(() => {
  const unscripted_urls = [...sdk_transport.unscripted_urls];
  for (const element of mounted_elements.splice(0)) element.remove();
  set_logging_enabled(false);
  document.documentElement.style.cssText = "";
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  expect(unscripted_urls).toEqual([]);
});

function first_call_of<Parameters_type extends unknown[]>(mock: { mock: { calls: Parameters_type[] } }): Parameters_type {
  const call = mock.mock.calls[0];
  if (!call) throw new Error("the function was never called");
  return call;
}

function mount_model_selection_section(): HTMLElement {
  const section = document.createElement("section");
  section.id = model_selection_section_id;
  section.hidden = true;
  mount_point_for_test().append(section);
  return section;
}

const audit_input_verdict = { entirely_true: true, reason: "Every claim checks out." };
const manipulation = { faulty_statement: "A subtly altered statement.", altered_fact: "The altered fact." };
const audit_delta_verdict = {
  fact_differs_only: true,
  faulty_statement_is_false: true,
  no_secondary_inconsistencies: true,
  notes: "Clean.",
};

async function run_ruse_flow_recording(
  after_step: (step_index: number) => void = () => undefined,
): Promise<{ options: Call_model_options[]; outcome: Ruse_generator_outcome }> {
  const options_seen: Call_model_options[] = [];
  const results = [audit_input_verdict, manipulation, audit_delta_verdict];
  const call = vi.fn<typeof call_model>(async (...call_arguments) => {
    const [, options] = call_arguments;
    const step_index = options_seen.length;
    options_seen.push(options);
    after_step(step_index);
    const result = results[step_index] ?? {};
    return { status: "message_ready", message: message_of({ content: [text_block(JSON.stringify(result))] }) };
  });
  const outcome = await run_ruse_generator_flow(person_API_key, "A statement.", call);
  return { options: options_seen, outcome };
}

describe("Shorthands", () => {
  test("The online tools are `web_search` and `web_fetch`", () => {
    expect(online_native_tools.map((tool) => tool.name)).toEqual(["web_search", "web_fetch"]);
  });

  test("The side-calls and the sort proposal are the calls on `auxiliary_model`", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_message({ content: [text_block("Something quiet.")] }));
    await build_thinking_visual_context().request_soundscape();
    const sort_call = vi.fn<typeof call_model>(async () => ({ status: "request_failed", detail: "Not needed." }));
    const conversation = stored_conversation_of(next_conversation_id());
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English", sort_call);
    await converse({ conversation_id: next_conversation_id() });
    const { options } = await run_ruse_flow_recording();
    const models_by_call: [string, string[]][] = [
      ["side_call", [sent_message_body(0).model]],
      ["sort_proposal", [first_call_of(sort_call)[1].model]],
      ["conversation_turn", [sent_message_body(1).model]],
      ["ruse_generator_steps", options.map((step_options) => step_options.model)],
    ];
    expect({
      ruse_generator_steps_seen: options.length > 0,
      calls_on_the_auxiliary_model: models_by_call
        .filter(([, models]) => models.includes(auxiliary_model))
        .map(([call_name]) => call_name),
    }).toEqual({ ruse_generator_steps_seen: true, calls_on_the_auxiliary_model: ["side_call", "sort_proposal"] });
  });

  test("The online tier is the tier that carries online tools (`Online_model_id`)", () => {
    const tool_names_by_model = selectable_otis_model_ids.map((model_id) =>
      (build_call_model_request({ model: model_id, online: true, instruction: "Check this.", max_tokens: 100 }).tools ?? []).flatMap(
        (tool) => ("name" in tool ? [tool.name] : []),
      ),
    );
    expect(tool_names_by_model).toEqual(selectable_otis_model_ids.map(() => ["web_search", "web_fetch"]));
  });

  test("The dev helper is `otis.list_anthropic_models()`", () => {
    expect(typeof otis_console().list_anthropic_models).toBe("function");
  });

  test("The transcript-replay path is `drive_tool_loop` and `replayed_prefix_from_turns`", async () => {
    const earlier_turns: { messages: Message_param[] }[] = [
      { messages: [user_message("The first prompt."), { role: "assistant", content: [text_block("The first reply.")] }] },
      { messages: [user_message("The second prompt."), { role: "assistant", content: [text_block("The second reply.")] }] },
    ];
    const prefix = replayed_prefix_from_turns(earlier_turns);
    const creator = scripted_creator([message_of()]);
    await drive_tool_loop(creator.create_message, [...prefix, user_message("The third prompt.")], unexpected_dispatch);
    expect({ prefix, handed_to_the_loop: creator.calls[0]?.slice(0, prefix.length) }).toEqual({
      prefix: earlier_turns.flatMap((turn) => turn.messages),
      handed_to_the_loop: prefix,
    });
  });

  test("The tool loop is `run_otis_tool_turn` / `drive_tool_loop`, the hand-rolled, tool-agnostic tool loop", async () => {
    const unheard_of_tool = tool_use_block("toolu_1", "a_tool_the_loop_never_heard_of", { anything: 1 });
    const dispatch = vi.fn<Tool_dispatch>(async () => ({ text: "Handled.", is_error: false }));
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [unheard_of_tool] }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    expect(dispatch.mock.calls.map(([tool_use]) => tool_use)).toEqual([unheard_of_tool]);
  });

  test("The stable-prefix marker is a per-block marker on the last `system` block", () => {
    const first = assemble_otis_prompt(prompt_input_of({ conversation: [user_message("The first conversation.")] }));
    const second = assemble_otis_prompt(prompt_input_of({ conversation: [user_message("The second conversation.")] }));
    const system_blocks = first.system as Text_block_param[];
    expect({
      marker_on_last_system_block: system_blocks[system_blocks.length - 1]?.cache_control,
      shared_between_conversations:
        JSON.stringify([first.system, first.tools]) === JSON.stringify([second.system, second.tools]),
    }).toEqual({ marker_on_last_system_block: { type: "ephemeral", ttl: "1h" }, shared_between_conversations: true });
  });

  test("The travelling marker is the top-level `cache_control` field", () => {
    const request = assemble_otis_prompt(prompt_input_of());
    expect({
      top_level: request.cache_control,
      on_a_message: JSON.stringify(request.messages).includes("cache_control"),
    }).toEqual({ top_level: { type: "ephemeral", ttl: "1h" }, on_a_message: false });
  });

  test("The uncached counterfactual is `input + cache_read + cache_creation`, billed at 1×", () => {
    const cost = compute_record_cost(
      usage_record_of({
        usage: {
          input_tokens: 100,
          cache_read_input_tokens: 300,
          cache_creation_input_tokens: 200,
          cache_creation: { ephemeral_1h_input_tokens: 200, ephemeral_5m_input_tokens: 0 },
        },
      }),
    );
    if (!cost.priced) throw new Error("the model has no price");
    expect(cost.baseline_input_usd).toBeCloseTo((600 / 1_000_000) * input_price_per_million(priced_model_id), 12);
  });

  test("Interpretation is USD pricing, per-conversation aggregation, and the savings verdict", () => {
    const report = build_usage_report([
      usage_record_of({ conversation_id: "conversation_a", usage: { input_tokens: 100, cache_read_input_tokens: 900 } }),
      usage_record_of({
        conversation_id: "conversation_b",
        usage: {
          input_tokens: 500,
          cache_creation_input_tokens: 500,
          cache_creation: { ephemeral_1h_input_tokens: 500, ephemeral_5m_input_tokens: 0 },
        },
      }),
    ]);
    const aggregates = Object.values(report.by_conversation);
    expect({
      conversations: Object.keys(report.by_conversation).sort(),
      priced_in_usd: aggregates.map((aggregate) => aggregate.total_usd > 0),
      carries_a_savings_verdict: aggregates.map((aggregate) => typeof aggregate.savings_percentage === "number"),
    }).toEqual({
      conversations: ["conversation_a", "conversation_b"],
      priced_in_usd: [true, true],
      carries_a_savings_verdict: [true, true],
    });
  });

  test("The CORS/offline signature is a missing HTTP status", () => {
    expect(classify_request_failure(new TypeError("Failed to fetch"))).toEqual({
      status: "request_unreachable",
      message: "Failed to fetch",
    });
  });

  test("A dispatch-less `Tool_bundle` is a `Tool_bundle` whose `dispatch` is optional", async () => {
    const handler = vi.fn<Tool_dispatch>(async () => ({ text: "Handled.", is_error: false }));
    const composed = compose_tool_bundles([
      { tools: online_native_tools },
      { tools: [custom_tool_of("a_custom_tool")], dispatch: handler },
    ]);
    const result = await composed.dispatch(tool_use_block("toolu_1", "web_search"));
    expect({
      merged_tool_names: composed.tools.map((tool) => tool.name),
      handler_calls: handler.mock.calls.length,
      answered_as_error: result.is_error,
    }).toEqual({ merged_tool_names: ["web_search", "web_fetch", "a_custom_tool"], handler_calls: 0, answered_as_error: true });
  });

  test("The governing realm is the ground-rules prose and the tool specs, composed as one unit", () => {
    const online_realm: Realm_entry = { name: "online", description: "A test realm.", body: "A test body." };
    const bundle = build_online_coupled_bundle([], online_realm);
    expect(bundle.tools.map((tool) => tool.name)).toEqual([read_realm_tool_name, ...online_native_tools.map((tool) => tool.name)]);
  });

  test("The field is the plain text field in which the technical config page collects the API key", async () => {
    const view = await render_technical_config();
    expect({
      field_tag: view.field.tagName,
      password_inputs: view.mount_point.querySelectorAll("input[type=password]").length,
    }).toEqual({ field_tag: "TEXTAREA", password_inputs: 0 });
  });

  test("`well_formed` is the prefix `sk-ant-` and 108 characters", () => {
    const prefix = "sk-ant-";
    const checks = [107, 108, 109].map((length) => check_API_key_input(prefix + "x".repeat(length - prefix.length)));
    expect(checks).toEqual(["wrong_length", "well_formed", "wrong_length"]);
  });

  test("A confirmed-invalid API key is HTTP 401 alone", () => {
    const removed_for: number[] = [];
    for (const status of [400, 401, 403, 404, 429, 500]) {
      write_stored_api_key(person_API_key);
      remove_confirmed_invalid_API_key(person_API_key, api_error_of(status));
      if (read_stored_api_key() === null) removed_for.push(status);
    }
    expect(removed_for).toEqual([401]);
  });

  test("A catch site is one of `request_otis_reply`, the message creator inside `run_otis_tool_turn`, and `call_model`", async () => {
    const request_paths: [string, () => Promise<unknown>][] = [
      ["request_otis_reply", () => request_otis_reply(person_API_key, plain_request())],
      ["run_otis_tool_turn", () => run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch)],
      ["call_model", () => call_model(person_API_key, single_call_options())],
      ["verify_api_key_connection", () => verify_api_key_connection(person_API_key)],
      ["fetch_available_models", () => fetch_available_models(person_API_key).catch(() => [])],
    ];
    const removals_attempted: Record<string, number> = {};
    for (const [name, run_request] of request_paths) {
      call_trace.events.length = 0;
      queue_answers(answer_error(401));
      await run_request();
      removals_attempted[name] = call_trace.events.filter((event) => event === "remove_confirmed_invalid_API_key").length;
    }
    expect(removals_attempted).toEqual({
      request_otis_reply: 1,
      run_otis_tool_turn: 1,
      call_model: 1,
      verify_api_key_connection: 0,
      fetch_available_models: 0,
    });
  });

  test("The API key removal flag is `otis_dio_API_key_removal_flag`", () => {
    expect(API_key_removal_flag_storage_key).toBe("otis_dio_API_key_removal_flag");
  });
});

describe("Model providers — Anthropic", () => {
  test("Otis talks to Anthropic's models directly from the browser", async () => {
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request());
    expect({
      origin: new URL(sent_request().url).origin,
      direct_browser_access: sent_request().headers.get("anthropic-dangerous-direct-browser-access"),
    }).toEqual({ origin: "https://api.anthropic.com", direct_browser_access: "true" });
  });

  test("Otis talks to Anthropic's models through the Messages API of the official SDK (`@anthropic-ai/sdk`)", async () => {
    const official = await vi.importActual<typeof import("@anthropic-ai/sdk")>("@anthropic-ai/sdk");
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request());
    expect({
      client_is_an_official_sdk_instance: create_anthropic_client(person_API_key) instanceof official.default,
      path: new URL(sent_request().url).pathname,
    }).toEqual({ client_is_an_official_sdk_instance: true, path: "/v1/messages" });
  });

  test("Otis uses the API key the person brings", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_message());
    await request_side_call({ model: auxiliary_model, instruction: "Say something.", max_tokens: 100 });
    expect(sent_request().headers.get("x-api-key")).toBe(person_API_key);
  });

  test("Web search and fact-checking are native to Anthropic", () => {
    expect(online_native_tools.map((tool) => Object.keys(tool).sort())).toEqual(online_native_tools.map(() => ["name", "type"]));
  });
});

describe("Models", () => {
  test("The constants `otis_model` and `auxiliary_model` are the defaults", async () => {
    queue_answers(answer_models());
    expect(await verify_api_key_connection(person_API_key)).toEqual({
      status: "models_missing",
      missing_model_ids: [otis_model, auxiliary_model],
    });
  });

  test("The constants `otis_model` and `auxiliary_model` are the same in every build", async () => {
    const constants_by_mode: unknown[] = [];
    for (const mode of ["development", "production", "test"]) {
      vi.stubEnv("MODE", mode);
      vi.stubEnv("DEV", mode !== "production");
      vi.stubEnv("PROD", mode === "production");
      vi.resetModules();
      const models = await import("@src/anthropic/anthropic_models");
      constants_by_mode.push([models.otis_model, models.auxiliary_model]);
    }
    expect(constants_by_mode).toEqual([
      [otis_model, auxiliary_model],
      [otis_model, auxiliary_model],
      [otis_model, auxiliary_model],
    ]);
  });

  test("The Otis model and its reasoning effort are a per-install selection in localStorage", () => {
    const chosen_effort = selectable_effort_other_than(otis_reasoning_effort);
    write_selected_otis_model(alternative_model);
    write_selected_reasoning_effort(chosen_effort);
    expect({
      model: localStorage.getItem(otis_model_storage_key),
      effort: localStorage.getItem(otis_reasoning_effort_storage_key),
    }).toEqual({ model: alternative_model, effort: chosen_effort });
  });

  test("The stored Otis model is validated on read against `selectable_otis_model_ids`", () => {
    const read_back = selectable_otis_model_ids.map((model_id) => {
      write_selected_otis_model(model_id);
      return read_selected_otis_model();
    });
    expect(read_back).toEqual([...selectable_otis_model_ids]);
  });

  test("The stored reasoning effort is validated on read against `selectable_reasoning_efforts`", () => {
    const read_back = selectable_reasoning_efforts.map((effort) => {
      write_selected_reasoning_effort(effort);
      return read_selected_reasoning_effort();
    });
    expect(read_back).toEqual([...selectable_reasoning_efforts]);
  });

  test("When the stored Otis model is empty, outdated, or hand-edited, the read falls back to the constants", () => {
    // The writer takes only a valid id, so a value that is empty, outdated, or hand-edited has to be put into storage directly.
    const stored_values: (string | null)[] = [null, "", "claude-3-opus-20240229", `${alternative_model} `, alternative_model.toUpperCase()];
    const read_back = stored_values.map((stored) => {
      if (stored === null) localStorage.removeItem(otis_model_storage_key);
      else localStorage.setItem(otis_model_storage_key, stored);
      return read_selected_otis_model();
    });
    expect(read_back).toEqual(stored_values.map(() => otis_model));
  });

  test("When the stored reasoning effort is empty, outdated, or hand-edited, the read falls back to the constants", () => {
    const some_effort = selectable_effort_other_than(otis_reasoning_effort);
    // The writer takes only a valid effort, so a value that is empty, outdated, or hand-edited has to be put into storage directly.
    const stored_values: (string | null)[] = [null, "", "ultra", `${some_effort} `, some_effort.toUpperCase()];
    const read_back = stored_values.map((stored) => {
      if (stored === null) localStorage.removeItem(otis_reasoning_effort_storage_key);
      else localStorage.setItem(otis_reasoning_effort_storage_key, stored);
      return read_selected_reasoning_effort();
    });
    expect(read_back).toEqual(stored_values.map(() => otis_reasoning_effort));
  });

  test("The conversation turn reads the Otis model selection fresh when it starts, rather than the constant", async () => {
    write_selected_otis_model(alternative_model);
    await converse({ conversation_id: next_conversation_id() });
    expect(sent_message_body().model).toBe(alternative_model);
  });

  test("meet-Otis reads the Otis model selection fresh when it starts, rather than the constant", async () => {
    write_stored_api_key(person_API_key);
    write_selected_otis_model(alternative_model);
    await send_meet_otis_message();
    expect(sent_message_body().model).toBe(alternative_model);
  });

  test("Each `ruse_generator` step reads the Otis model selection fresh when it starts, rather than the constant", async () => {
    const selections = [alternative_model, second_alternative_model, alternative_model];
    write_selected_otis_model(alternative_model);
    const { options } = await run_ruse_flow_recording((step_index) => {
      const next_selection = selections[step_index + 1];
      if (next_selection) write_selected_otis_model(next_selection);
    });
    expect(options.map((step_options) => step_options.model)).toEqual(selections);
  });

  test("`auxiliary_model` is a constant only and is never selectable", () => {
    // The writer's type refuses this id, so it is stored directly, the way a hand edit would store it.
    localStorage.setItem(otis_model_storage_key, auxiliary_model);
    expect({
      among_the_selectable_ids: (selectable_otis_model_ids as readonly string[]).includes(auxiliary_model),
      selection_after_storing_it: read_selected_otis_model(),
    }).toEqual({ among_the_selectable_ids: false, selection_after_storing_it: otis_model });
  });

  test("The side-calls and the sort proposal use `auxiliary_model`", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_message({ content: [text_block("Something quiet.")] }));
    await build_thinking_visual_context().request_soundscape();
    const call = vi.fn<typeof call_model>(async () => ({ status: "request_failed", detail: "Not needed." }));
    const conversation = stored_conversation_of(next_conversation_id());
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English", call);
    const [, sort_proposal_options] = first_call_of(call);
    expect([sent_message_body().model, sort_proposal_options.model]).toEqual([auxiliary_model, auxiliary_model]);
  });

  test("The selection is edited on the technical config page, in a section that `Ctrl+Shift+L` reveals", async () => {
    const view = await render_technical_config();
    const hidden_before_the_hotkey = view.model_section.hidden;
    press_key(document.body, model_selection_hotkey_init);
    const hidden_after_the_hotkey = view.model_section.hidden;
    choose_option(view.otis_model_select, alternative_model);
    expect({
      hidden_before_the_hotkey,
      hidden_after_the_hotkey,
      stored_selection: read_selected_otis_model(),
    }).toEqual({ hidden_before_the_hotkey: true, hidden_after_the_hotkey: false, stored_selection: alternative_model });
  });

  test("`install_model_selection_hotkey` toggles the `model_selection_revealed` flag", () => {
    mount_model_selection_section();
    const stored_flag: (string | null)[] = [];
    press_key(document.body, model_selection_hotkey_init);
    stored_flag.push(localStorage.getItem(model_selection_revealed_storage_key));
    press_key(document.body, model_selection_hotkey_init);
    stored_flag.push(localStorage.getItem(model_selection_revealed_storage_key));
    expect(stored_flag).toEqual(["true", "false"]);
  });

  test("`install_model_selection_hotkey` is matched on the physical key, so it works on every keyboard layout", () => {
    mount_model_selection_section();
    press_key(document.body, { code: "KeyL", key: "n", ctrlKey: true, shiftKey: true });
    const physical_key_toggled = read_model_selection_revealed();
    write_model_selection_revealed(false);
    press_key(document.body, { code: "KeyK", key: "L", ctrlKey: true, shiftKey: true });
    const printed_letter_toggled = read_model_selection_revealed();
    expect([physical_key_toggled, printed_letter_toggled]).toEqual([true, false]);
  });

  test("On macOS, Cmd stands in for Ctrl in `install_model_selection_hotkey`", () => {
    mount_model_selection_section();
    press_key(document.body, { code: "KeyL", metaKey: true, shiftKey: true });
    expect(read_model_selection_revealed()).toBe(true);
  });

  test("`install_model_selection_hotkey` acts only while the technical config page is rendered", async () => {
    press_key(document.body, model_selection_hotkey_init);
    const before_the_page = read_model_selection_revealed();
    const view = await render_technical_config();
    press_key(document.body, model_selection_hotkey_init);
    const while_the_page_is_rendered = read_model_selection_revealed();
    view.mount_point.remove();
    press_key(document.body, model_selection_hotkey_init);
    const after_the_page_is_gone = read_model_selection_revealed();
    expect([before_the_page, while_the_page_is_rendered, after_the_page_is_gone]).toEqual([false, true, true]);
  });

  test("Every call on the Otis model thinks adaptively", async () => {
    await converse({ conversation_id: next_conversation_id() });
    write_stored_api_key(person_API_key);
    await send_meet_otis_message();
    const { options } = await run_ruse_flow_recording();
    expect([
      sent_message_body(0).thinking?.type,
      sent_message_body(1).thinking?.type,
      ...options.map((step_options) => build_call_model_request(step_options).thinking?.type),
    ]).toEqual(["adaptive", "adaptive", "adaptive", "adaptive", "adaptive"]);
  });

  test("The model ids are a typed union rather than bare strings", () => {
    expectTypeOf(otis_model).toEqualTypeOf<Online_model_id>();
    expectTypeOf(auxiliary_model).toEqualTypeOf<Auxiliary_model_id>();
    expectTypeOf<Model_id>().not.toEqualTypeOf<string>();
    expectTypeOf<string>().not.toExtend<Model_id>();
    expectTypeOf<Online_model_id | Auxiliary_model_id>().toEqualTypeOf<Model_id>();
  });

  test("A call that needs online tools cannot be handed a model that does not support them", () => {
    type Auxiliary_with_online_tools = { model: Auxiliary_model_id; online: true; instruction: string; max_tokens: number };
    type Online_with_online_tools = { model: Online_model_id; online: true; instruction: string; max_tokens: number };
    expectTypeOf<Auxiliary_with_online_tools>().not.toExtend<Call_model_options>();
    expectTypeOf<Auxiliary_with_online_tools>().not.toExtend<Side_call_options>();
    expectTypeOf<Online_with_online_tools>().toExtend<Call_model_options>();
    expectTypeOf<Online_with_online_tools>().toExtend<Side_call_options>();
  });

  test("The connection test is a `GET /v1/models` call", async () => {
    queue_answers(answer_models(otis_model, auxiliary_model));
    await verify_api_key_connection(person_API_key);
    expect({ method: sent_request().method, path: new URL(sent_request().url).pathname }).toEqual({
      method: "GET",
      path: "/v1/models",
    });
  });

  test("The connection test confirms that both the selected Otis model and `auxiliary_model` are available on the account", async () => {
    write_selected_otis_model(alternative_model);
    queue_answers(answer_models(alternative_model, auxiliary_model));
    expect(await verify_api_key_connection(person_API_key)).toEqual({ status: "connection_ok" });
  });

  test("When the selected Otis model or `auxiliary_model` is missing from the account, the connection test fails with a browser `alert`", async () => {
    const view = await render_technical_config();
    queue_answers(answer_models(otis_model));
    enter_text(view.field, person_API_key);
    view.test_button.click();
    await wait_until(() => {
      expect(alert_spy).toHaveBeenCalledTimes(1);
    });
  });

  test("The connection test keeps the fetched catalog in memory for the session", async () => {
    queue_answers(answer_models(otis_model, auxiliary_model));
    await verify_api_key_connection(person_API_key);
    expect({
      remembered_model_ids: get_remembered_anthropic_models().map((model) => model.id),
      persisted_entries: localStorage.length,
    }).toEqual({ remembered_model_ids: [otis_model, auxiliary_model], persisted_entries: 0 });
  });

  test("The dev helper `otis.list_anthropic_models()` prints the live list to the console", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_models(otis_model, auxiliary_model));
    await otis_console().list_anthropic_models();
    expect({
      printed_JSON: console_log_spy.mock.calls.map((call) => call[0]),
      table_rows: first_call_of(console_table_spy)[0],
    }).toEqual({
      printed_JSON: [JSON.stringify([model_info_of(otis_model), model_info_of(auxiliary_model)], null, 2)],
      table_rows: [otis_model, auxiliary_model].map((model_id) => ({
        id: model_id,
        display_name: `Display name of ${model_id}`,
        context_window_tokens: 1_000_000,
        max_output_tokens: 128_000,
      })),
    });
  });
});

function opaque_base64(seed: string, length: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let state = 0;
  for (const character of seed) state = (state * 31 + character.charCodeAt(0)) >>> 0;
  let result = "";
  for (let index = 0; index < length; index += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    result += alphabet.charAt(state >>> 26);
  }
  return `${result}==`;
}

function content_blocks_of(messages: Message_param[]): Record<string, unknown>[] {
  return messages.flatMap((message) =>
    typeof message.content === "string" ? [] : (message.content as unknown as Record<string, unknown>[]),
  );
}

describe("Configuration", () => {
  test("`otis_thinking_config` is the one shared builder for the `thinking` object", () => {
    expect([otis_thinking_config("adaptive"), otis_thinking_config("disabled")]).toEqual([
      { type: "adaptive", display: otis_thinking_display },
      { type: "disabled" },
    ]);
  });

  test("The Otis model's own turns (`assemble_otis_prompt`) build the `thinking` object through `otis_thinking_config`, never inline", () => {
    const adaptive = assemble_otis_prompt(prompt_input_of({ thinking_type: "adaptive" })).thinking;
    const disabled = assemble_otis_prompt(prompt_input_of({ thinking_type: "disabled" })).thinking;
    expect([adaptive, disabled]).toEqual([
      {
        ...otis_thinking_config("adaptive"),
        block_binding: { prefix_mismatch_behavior: thinking_prefix_mismatch_behavior },
      },
      otis_thinking_config("disabled"),
    ]);
  });

  test("The `ruse_generator`'s `call_model` steps build the `thinking` object through `otis_thinking_config`, never inline", async () => {
    const { options } = await run_ruse_flow_recording();
    const sentinel = { type: "enabled", budget_tokens: 4321 } as const;
    for (let step = 0; step < options.length; step += 1) {
      vi.mocked(otis_thinking_config).mockReturnValueOnce(sentinel);
    }
    expect({
      steps_seen: options.length > 0,
      thinking: options.map((step_options) => build_call_model_request(step_options).thinking),
    }).toEqual({ steps_seen: true, thinking: options.map(() => sentinel) });
  });

  test("`display` is always stamped explicitly via `otis_thinking_display`, rather than left to the API's own per-model default", async () => {
    const { options } = await run_ruse_flow_recording();
    const thinking_configs = [
      otis_thinking_config("adaptive"),
      otis_conversation_thinking_config("adaptive"),
      assemble_otis_prompt(prompt_input_of()).thinking,
      ...options.map((step_options) => build_call_model_request(step_options).thinking),
    ];
    expect(thinking_configs.map((config) => (config && "display" in config ? config.display : undefined))).toEqual(
      thinking_configs.map(() => otis_thinking_display),
    );
  });

  test("`otis_thinking_display` is hard-set to `\"omitted\"`", () => {
    expect(otis_thinking_display).toBe("omitted");
  });

  test("`otis_model_max_tokens` is the one output cap for the conversation turn", async () => {
    await converse({ conversation_id: next_conversation_id() });
    expect(sent_message_body().max_tokens).toBe(otis_model_max_tokens);
  });

  test("`otis_model_max_tokens` is the one output cap for meet-Otis", async () => {
    write_stored_api_key(person_API_key);
    await send_meet_otis_message();
    expect(sent_message_body().max_tokens).toBe(otis_model_max_tokens);
  });

  test("`otis_model_max_tokens` is the one output cap for the `ruse_generator` steps", async () => {
    const { options } = await run_ruse_flow_recording();
    expect({ steps_seen: options.length > 0, caps: [...new Set(options.map((step_options) => step_options.max_tokens))] }).toEqual({
      steps_seen: true,
      caps: [otis_model_max_tokens],
    });
  });

  test("When a cap is hit, the turn resolves as `reply_truncated`", async () => {
    const result = await converse({
      conversation_id: next_conversation_id(),
      answers: [answer_message({ stop_reason: "max_tokens", usage: { output_tokens: otis_model_max_tokens } })],
    });
    expect(result).toEqual({
      kind: "reply_failed",
      reply_failure: { status: "reply_truncated", output_tokens: otis_model_max_tokens },
    });
  });

  test("When a cap is hit, a paid reply is discarded", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      answers: [answer_message({ stop_reason: "max_tokens", content: [text_block("A reply that was cut o")] })],
    });
    expect(await stored_turns_of(conversation_id)).toEqual([]);
  });

  test("`otis_model_max_tokens` is below the SDK's non-streaming ceiling", async () => {
    const statuses: string[] = [];
    for (const model_id of selectable_otis_model_ids) {
      queue_answers(answer_message());
      const outcome = await request_otis_reply(person_API_key, {
        model: model_id,
        max_tokens: otis_model_max_tokens,
        messages: [user_message("Say something.")],
      });
      statuses.push(outcome.status);
    }
    expect({ statuses, requests_sent: sdk_transport.requests.length }).toEqual({
      statuses: selectable_otis_model_ids.map(() => "reply_ready"),
      requests_sent: selectable_otis_model_ids.length,
    });
  });
});

describe("Round-trip handling", () => {
  test("The `signature` field of a thinking block round-trips byte-identical, whatever the `display` setting", async () => {
    const conversation_id = next_conversation_id();
    const signature_without_display = opaque_base64("omitted", 400);
    const signature_with_display = opaque_base64("summarized", 400);
    await converse({
      conversation_id,
      answers: [
        answer_message({
          content: [{ type: "thinking", thinking: "", signature: signature_without_display }, text_block("The first reply.")],
        }),
      ],
    });
    await converse({
      conversation_id,
      answers: [
        answer_message({
          content: [
            { type: "thinking", thinking: "A summary of the thought.", signature: signature_with_display },
            text_block("The second reply."),
          ],
        }),
      ],
    });
    await converse({ conversation_id });
    const replayed_signatures = content_blocks_of(sent_message_body(2).messages)
      .filter((block) => block.type === "thinking")
      .map((block) => block.signature);
    expect(replayed_signatures).toEqual([signature_without_display, signature_with_display]);
  });

  test("`thinking` blocks round-trip correctly", async () => {
    const conversation_id = next_conversation_id();
    const thinking_block = { type: "thinking", thinking: "A line of thought.", signature: opaque_base64("thinking", 200) };
    await converse({
      conversation_id,
      answers: [answer_message({ content: [thinking_block, text_block("The first reply.")] })],
    });
    await converse({ conversation_id });
    expect(content_blocks_of(sent_message_body(1).messages).filter((block) => block.type === "thinking")).toEqual([
      thinking_block,
    ]);
  });

  test("`redacted_thinking` blocks round-trip correctly", async () => {
    const conversation_id = next_conversation_id();
    const redacted_block = { type: "redacted_thinking", data: opaque_base64("redacted", 300) };
    await converse({
      conversation_id,
      answers: [answer_message({ content: [redacted_block, text_block("The first reply.")] })],
    });
    await converse({ conversation_id });
    expect(content_blocks_of(sent_message_body(1).messages).filter((block) => block.type === "redacted_thinking")).toEqual([
      redacted_block,
    ]);
  });

  test("The transcript-replay path (`drive_tool_loop`, `replayed_prefix_from_turns`) is block-type-agnostic", async () => {
    const unknown_block = { type: "block_type_from_the_future", payload: { nested: [1, 2, 3] } };
    const closing_content = [unknown_block, text_block("Done.")];
    const creator = scripted_creator([message_of({ content: closing_content })]);
    const outcome = ready_reply(await drive_tool_loop(creator.create_message, [], unexpected_dispatch));
    expect(replayed_prefix_from_turns([{ messages: outcome.messages }])).toStrictEqual([
      { role: "assistant", content: closing_content },
    ]);
  });

  test("On the transcript-replay path, response content is re-appended as one opaque array, never filtered or rebuilt block-by-block", async () => {
    const first_content = [
      { type: "thinking", thinking: "", signature: opaque_base64("loop", 100) },
      { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "something" } },
      {
        type: "web_search_tool_result",
        tool_use_id: "srvtoolu_1",
        content: [
          {
            type: "web_search_result",
            url: "https://example.test/",
            title: "A title",
            encrypted_content: opaque_base64("content", 120),
            page_age: null,
          },
        ],
      },
      { type: "block_type_from_the_future", payload: { nested: [1, 2, 3] } },
      tool_use_block("toolu_1", "a_tool"),
    ];
    const creator = scripted_creator([message_of({ stop_reason: "tool_use", content: first_content }), message_of()]);
    await drive_tool_loop(creator.create_message, [], accepting_dispatch);
    expect(creator.calls[1]?.[0]).toStrictEqual({ role: "assistant", content: first_content });
  });

  test("On the transcript-replay path, response content is re-stored as one opaque array, never filtered or rebuilt block-by-block", async () => {
    const conversation_id = next_conversation_id();
    const response_content = [
      { type: "thinking", thinking: "A line of thought.", signature: opaque_base64("stored", 150) },
      { type: "block_type_from_the_future", payload: { nested: [1, 2, 3] } },
      text_block("The reply."),
    ];
    await converse({ conversation_id, answers: [answer_message({ content: response_content })] });
    const [turn] = await stored_turns_of(conversation_id);
    const stored_messages = turn?.messages ?? [];
    expect(stored_messages[stored_messages.length - 1]).toEqual({ role: "assistant", content: response_content });
  });
});

const declined_message_parts: Message_parts = {
  stop_reason: "refusal",
  stop_details: refusal_details_of({ category: "cyber", explanation: "The request was declined." }),
  content: [text_block("The provider's decline prose.")],
};

function single_call_options(): Call_model_options {
  return { model: auxiliary_model, instruction: "Say something.", max_tokens: 100 };
}

describe("The call seam", () => {
  test("The call seam creates every client (`create_anthropic_client`)", async () => {
    queue_answers(answer_message(), answer_message(), answer_message(), answer_models(otis_model));
    await request_otis_reply(person_API_key, plain_request());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    await call_model(person_API_key, single_call_options());
    await fetch_available_models(person_API_key);
    expect(sdk_transport.constructions).toEqual(
      Array.from({ length: 4 }, () => ({ apiKey: person_API_key, dangerouslyAllowBrowser: true })),
    );
  });

  test("Every model request goes through the SDK's `beta.messages` namespace", async () => {
    queue_answers(answer_message(), answer_message(), answer_message());
    await request_otis_reply(person_API_key, plain_request());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    await call_model(person_API_key, single_call_options());
    expect(sdk_transport.requests.map((request) => request.url)).toEqual(
      Array.from({ length: 3 }, () => "https://api.anthropic.com/v1/messages?beta=true"),
    );
  });

  test("One module holds the SDK's message/tool/content/stop-reason surface", () => {
    const types_source = source_texts["../../src/anthropic/anthropic_types.ts"] ?? "";
    const surface = ["Message_param", "Message", "Tool_union", "Message_create_params", "Stop_reason"];
    expect(surface.filter((name) => !new RegExp(`^export type ${name}\\b`, "m").test(types_source))).toEqual([]);
  });

  test("Every other module imports that surface from that module rather than from the SDK directly", () => {
    expect(source_files_matching(/Anthropic\.Beta\b/)).toEqual(["src/anthropic/anthropic_types.ts"]);
  });

  test("The client is constructed with `dangerouslyAllowBrowser: true`", () => {
    create_anthropic_client(person_API_key);
    expect(sdk_transport.constructions).toEqual([{ apiKey: person_API_key, dangerouslyAllowBrowser: true }]);
  });

  test("`request_otis_reply` is a single non-tool request, the side-calls' single-shot path", async () => {
    queue_answers(answer_message({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] }));
    await request_otis_reply(person_API_key, plain_request());
    expect(message_requests()).toHaveLength(1);
  });

  test("`request_otis_reply` classifies the 200 through `interpret_single_shot_reply`", async () => {
    queue_answers(answer_message(declined_message_parts), answer_message());
    const outcomes = [
      await request_otis_reply(person_API_key, plain_request()),
      await request_otis_reply(person_API_key, plain_request()),
    ];
    expect(outcomes).toEqual([
      interpret_single_shot_reply(message_of(declined_message_parts)),
      interpret_single_shot_reply(message_of()),
    ]);
  });

  test("`interpret_single_shot_reply` surfaces a provider refusal as its own `refused` outcome", () => {
    expect(interpret_single_shot_reply(message_of(declined_message_parts))).toEqual({
      status: "refused",
      category: "cyber",
      explanation: "The request was declined.",
    });
  });

  test("`interpret_single_shot_reply` yields the concatenated text for every other 200", () => {
    const stop_reasons: Stop_reason[] = [
      "end_turn",
      "stop_sequence",
      "max_tokens",
      "tool_use",
      "pause_turn",
      "model_context_window_exceeded",
    ];
    const reply_words = stop_reasons.map((stop_reason) => {
      const outcome = interpret_single_shot_reply(
        message_of({ stop_reason, content: [text_block("first part"), text_block("second part")] }),
      );
      return outcome.status === "reply_ready" ? outcome.reply_text.split(/\s+/) : [];
    });
    expect(reply_words).toEqual(stop_reasons.map(() => ["first", "part", "second", "part"]));
  });

  test("In `request_otis_reply`, a thrown request resolves through `classify_request_failure`", async () => {
    queue_answers(answer_error(429, "rate_limit_error"));
    expect(await request_otis_reply(person_API_key, plain_request())).toMatchObject({
      status: "provider_transient",
      http_status: 429,
      error_type: "rate_limit_error",
      request_id: "req_header",
    });
  });

  test("The tool loop creates the message", async () => {
    const creator = scripted_creator([message_of({ content: [text_block("The created message.")] })]);
    const outcome = await drive_tool_loop(creator.create_message, [user_message("Hello.")], unexpected_dispatch);
    expect({ creator_calls: creator.calls.length, reply_text: ready_reply(outcome).reply_text }).toEqual({
      creator_calls: 1,
      reply_text: "The created message.",
    });
  });

  test("The tool loop classifies the message", async () => {
    const stop_reasons: Stop_reason[] = ["end_turn", "refusal", "max_tokens", "model_context_window_exceeded"];
    const statuses: string[] = [];
    for (const stop_reason of stop_reasons) {
      const creator = scripted_creator([message_of({ stop_reason, content: [text_block("Some words.")] })]);
      statuses.push((await drive_tool_loop(creator.create_message, [], unexpected_dispatch)).status);
    }
    expect(statuses).toEqual(["reply_ready", "refused", "reply_truncated", "context_exhausted"]);
  });

  test("While the model asks for tools, the tool loop runs each `tool_use` block through the dispatch function", async () => {
    const first = tool_use_block("toolu_1", "first_tool");
    const second = tool_use_block("toolu_2", "second_tool");
    const dispatch = vi.fn<Tool_dispatch>(async () => ({ text: "A tool result.", is_error: false }));
    const creator = scripted_creator([message_of({ stop_reason: "tool_use", content: [first, second] }), message_of()]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    expect(dispatch.mock.calls.map(([tool_use]) => tool_use)).toEqual([first, second]);
  });

  test("The tool loop runs the `tool_use` blocks one at a time", async () => {
    const events: string[] = [];
    const dispatch: Tool_dispatch = async (tool_use) => {
      events.push(`start ${tool_use.id}`);
      await new Promise((resolve) => setTimeout(resolve, tool_use.id === "toolu_1" ? 20 : 0));
      events.push(`end ${tool_use.id}`);
      return { text: "A tool result.", is_error: false };
    };
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "slow_tool"), tool_use_block("toolu_2", "quick_tool")] }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    expect(events).toEqual(["start toolu_1", "end toolu_1", "start toolu_2", "end toolu_2"]);
  });

  test("The tool loop appends the `tool_result` blocks", async () => {
    const dispatch: Tool_dispatch = async (tool_use) => ({ text: `Result of ${tool_use.id}.`, is_error: tool_use.id === "toolu_2" });
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "first_tool"), tool_use_block("toolu_2", "second_tool")] }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    const messages_of_the_second_call = creator.calls[1] ?? [];
    expect(messages_of_the_second_call[messages_of_the_second_call.length - 1]).toEqual({
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "toolu_1", content: "Result of toolu_1.", is_error: false },
        { type: "tool_result", tool_use_id: "toolu_2", content: "Result of toolu_2.", is_error: true },
      ],
    });
  });

  test("The tool loop re-calls after appending the `tool_result` blocks", async () => {
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] }),
      message_of(),
    ]);
    const outcome = await drive_tool_loop(creator.create_message, [], accepting_dispatch);
    expect({ creator_calls: creator.calls.length, status: outcome.status }).toEqual({
      creator_calls: 2,
      status: "reply_ready",
    });
  });

  test("The tool loop is capped at 10 rounds", async () => {
    const creator = scripted_creator([message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] })], {
      repeat_last: true,
    });
    const outcome = await drive_tool_loop(creator.create_message, [], accepting_dispatch);
    expect({ creator_calls: creator.calls.length, outcome }).toEqual({
      creator_calls: 10,
      outcome: { status: "tool_rounds_exhausted", round_limit: 10 },
    });
  });

  test("The tool loop returns one resolved `Otis_reply_outcome`", async () => {
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "first_tool")] }),
      message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_2", "second_tool")] }),
      message_of({ content: [text_block("Done.")] }),
    ]);
    const outcome = await drive_tool_loop(creator.create_message, [user_message("Hello.")], accepting_dispatch);
    expect({ status: outcome.status, keys: Object.keys(outcome).sort() }).toEqual({
      status: "reply_ready",
      keys: ["entries", "message_id", "messages", "reply_text", "status"],
    });
  });

  test("A ready reply carries the tool entries it dispatched", async () => {
    const dispatch: Tool_dispatch = async (tool_use) =>
      tool_use.name === "recording_tool"
        ? { text: "Recorded.", is_error: false, entry: { outcome: "ok", record: { answer: 42 } } }
        : { text: "Plain.", is_error: false };
    const creator = scripted_creator([
      message_of({
        stop_reason: "tool_use",
        content: [tool_use_block("toolu_1", "recording_tool", { question: 1 }), tool_use_block("toolu_2", "plain_tool")],
      }),
      message_of(),
    ]);
    const outcome = ready_reply(await drive_tool_loop(creator.create_message, [], dispatch));
    expect(outcome.entries).toEqual([
      {
        tool_name: "recording_tool",
        tool_use_id: "toolu_1",
        call_input: { question: 1 },
        result: { outcome: "ok", record: { answer: 42 } },
      },
    ]);
  });

  test("A ready reply carries `messages`, everything the loop appended beyond the caller-supplied prefix", async () => {
    const asking_content = [tool_use_block("toolu_1", "a_tool")];
    const closing_content = [text_block("Done.")];
    const creator = scripted_creator([
      message_of({ stop_reason: "tool_use", content: asking_content }),
      message_of({ content: closing_content }),
    ]);
    const prefix = [user_message("Earlier."), user_message("Hello.")];
    const outcome = ready_reply(await drive_tool_loop(creator.create_message, prefix, accepting_dispatch));
    expect(outcome.messages).toEqual([
      { role: "assistant", content: asking_content },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "A tool result.", is_error: false }] },
      { role: "assistant", content: closing_content },
    ]);
  });

  test("A ready reply carries `message_id`, the terminal response's own id", async () => {
    const creator = scripted_creator([
      message_of({ id: "msg_first", stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] }),
      message_of({ id: "msg_terminal" }),
    ]);
    const outcome = ready_reply(await drive_tool_loop(creator.create_message, [], accepting_dispatch));
    expect(outcome.message_id).toBe("msg_terminal");
  });

  test("A failure state carries only its own payload", async () => {
    async function keys_of_the_outcome(creator: Message_creator): Promise<string[]> {
      return Object.keys(await drive_tool_loop(creator, [], accepting_dispatch)).sort();
    }
    const failing_creator: Message_creator = async () => {
      throw api_error_of(429, "rate_limit_error");
    };
    expect({
      refused: await keys_of_the_outcome(scripted_creator([message_of(declined_message_parts)]).create_message),
      reply_truncated: await keys_of_the_outcome(
        scripted_creator([message_of({ stop_reason: "max_tokens", usage: { output_tokens: 123 } })]).create_message,
      ),
      context_exhausted: await keys_of_the_outcome(
        scripted_creator([message_of({ stop_reason: "model_context_window_exceeded", content: [] })]).create_message,
      ),
      tool_rounds_exhausted: await keys_of_the_outcome(
        scripted_creator([message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] })], {
          repeat_last: true,
        }).create_message,
      ),
      reply_empty: await keys_of_the_outcome(scripted_creator([message_of({ content: [] })]).create_message),
      provider_transient: await keys_of_the_outcome(failing_creator),
    }).toEqual({
      refused: ["category", "explanation", "status"],
      reply_truncated: ["output_tokens", "status"],
      context_exhausted: ["status"],
      tool_rounds_exhausted: ["round_limit", "status"],
      reply_empty: ["content_block_types", "status"],
      provider_transient: ["error_type", "http_status", "message", "request_id", "status"],
    });
  });

  test("On `pause_turn`, a non-final stop reason", async () => {
    const paused_content = [{ type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "something" } }];
    const creator = scripted_creator([
      message_of({ stop_reason: "pause_turn", content: paused_content }),
      message_of({ content: [text_block("Resumed.")] }),
    ]);
    const prefix = [user_message("Hello.")];
    await drive_tool_loop(creator.create_message, prefix, unexpected_dispatch);
    expect(creator.calls[1]).toEqual([...prefix, { role: "assistant", content: paused_content }]);
  });

  test("The tool loop is non-streaming", async () => {
    queue_answers(answer_message());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    expect(sent_message_body().stream).toBeUndefined();
  });

  test("`verify_api_key_connection` is the test-connection call", async () => {
    const view = await render_technical_config();
    queue_answers(answer_models(otis_model, auxiliary_model));
    enter_text(view.field, other_person_API_key);
    view.test_button.click();
    await wait_until(() => {
      expect(view.navigate).toHaveBeenCalledTimes(2);
    });
    expect({
      method: sent_request().method,
      path: new URL(sent_request().url).pathname,
      API_key: sent_request().headers.get("x-api-key"),
    }).toEqual({ method: "GET", path: "/v1/models", API_key: other_person_API_key });
  });

  test("`verify_api_key_connection` lists models via `GET /v1/models`", async () => {
    queue_answers(answer_models(otis_model, auxiliary_model));
    await verify_api_key_connection(person_API_key);
    expect(sdk_transport.requests.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual([
      "GET /v1/models",
    ]);
  });

  test("`verify_api_key_connection` confirms the selected Otis model and `auxiliary_model` are present", async () => {
    write_selected_otis_model(alternative_model);
    queue_answers(answer_models(alternative_model, auxiliary_model));
    expect(await verify_api_key_connection(person_API_key)).toEqual({ status: "connection_ok" });
  });

  test("When the selected Otis model or `auxiliary_model` is not present, `verify_api_key_connection` answers `models_missing`", async () => {
    write_selected_otis_model(alternative_model);
    const outcomes = [];
    for (const catalog of [[auxiliary_model], [alternative_model], []]) {
      queue_answers(answer_models(...catalog));
      outcomes.push(await verify_api_key_connection(person_API_key));
    }
    expect(outcomes).toEqual([
      { status: "models_missing", missing_model_ids: [alternative_model] },
      { status: "models_missing", missing_model_ids: [auxiliary_model] },
      { status: "models_missing", missing_model_ids: [alternative_model, auxiliary_model] },
    ]);
  });

  test("`verify_api_key_connection` remembers the catalog", async () => {
    queue_answers(answer_models(otis_model, auxiliary_model, "a_model_of_no_concern"));
    await verify_api_key_connection(person_API_key);
    expect(get_remembered_anthropic_models().map((model) => model.id)).toEqual([
      otis_model,
      auxiliary_model,
      "a_model_of_no_concern",
    ]);
  });

  test("`fetch_available_models` lists models", async () => {
    queue_answers(
      () => JSON_response({ data: [model_info_of("model_a"), model_info_of("model_b")], has_more: true, first_id: "model_a", last_id: "model_b" }),
      () => JSON_response({ data: [model_info_of("model_c")], has_more: false, first_id: "model_c", last_id: "model_c" }),
    );
    const models = await fetch_available_models(person_API_key);
    expect(models.map((model) => model.id)).toEqual(["model_a", "model_b", "model_c"]);
  });

  test("`fetch_available_models` backs the connection test", async () => {
    queue_answers(answer_models(otis_model, auxiliary_model));
    await fetch_available_models(person_API_key);
    const requests_of_the_fetch = sdk_transport.requests.map((request) => `${request.method} ${request.url}`);
    sdk_transport.requests.length = 0;
    queue_answers(answer_models(otis_model, auxiliary_model));
    await verify_api_key_connection(person_API_key);
    expect(sdk_transport.requests.map((request) => `${request.method} ${request.url}`)).toEqual(requests_of_the_fetch);
  });

  test("`fetch_available_models` backs the dev helper", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_models(otis_model, auxiliary_model));
    await fetch_available_models(person_API_key);
    const requests_of_the_fetch = sdk_transport.requests.map((request) => `${request.method} ${request.url}`);
    sdk_transport.requests.length = 0;
    queue_answers(answer_models(otis_model, auxiliary_model));
    await otis_console().list_anthropic_models();
    expect(sdk_transport.requests.map((request) => `${request.method} ${request.url}`)).toEqual(requests_of_the_fetch);
  });

  test("`call_model` is one request/response for the deterministic `ruse_generator` steps and the sort proposal", async () => {
    queue_answers(
      answer_message({ content: [text_block(JSON.stringify(audit_input_verdict))] }),
      answer_message({ content: [text_block(JSON.stringify(manipulation))] }),
      answer_message({ content: [text_block(JSON.stringify(audit_delta_verdict))] }),
    );
    await run_ruse_generator_flow(person_API_key, "A statement.");
    const requests_of_the_ruse_flow = message_requests().length;
    const conversation = stored_conversation_of(next_conversation_id());
    queue_answers(
      answer_message({ content: [text_block(JSON.stringify({ title: "A title", summary: "A summary.", category: "A category" }))] }),
    );
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English");
    expect({ ruse_flow: requests_of_the_ruse_flow, sort_proposal: message_requests().length - requests_of_the_ruse_flow }).toEqual({
      ruse_flow: 3,
      sort_proposal: 1,
    });
  });

  test("`call_model` returns `message_ready` with the message, `refused`, or `request_failed`", async () => {
    queue_answers(answer_message(), answer_message(declined_message_parts), answer_error(500));
    const outcomes: Call_model_outcome[] = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      outcomes.push(await call_model(person_API_key, single_call_options()));
    }
    expect(outcomes.map((outcome) => outcome.status)).toEqual(["message_ready", "refused", "request_failed"]);
  });

  test("`call_model` reuses the seam's `create_anthropic_client`", async () => {
    queue_answers(answer_message());
    await call_model(person_API_key, single_call_options());
    expect({
      seam_clients_created: call_trace.events.filter((event) => event === "create_anthropic_client"),
      sdk_clients_constructed: sdk_transport.constructions.length,
    }).toEqual({ seam_clients_created: ["create_anthropic_client"], sdk_clients_constructed: 1 });
  });

  test("`call_model` reuses the seam's `describe_request_failure`", async () => {
    queue_answers(answer_error(500));
    const outcome = await call_model(person_API_key, single_call_options());
    expect({
      seam_descriptions: call_trace.events.filter((event) => event === "describe_request_failure"),
      detail_starts_as_the_seam_describes_a_status: outcome.status === "request_failed" && /^HTTP 500 — /.test(outcome.detail),
    }).toEqual({ seam_descriptions: ["describe_request_failure"], detail_starts_as_the_seam_describes_a_status: true });
  });

  test("`call_model` does not loop on `pause_turn`: a non-final response is the caller's own transient failure", async () => {
    queue_answers(...Array.from({ length: 3 }, () => answer_message({ stop_reason: "pause_turn", content: [] })));
    const outcome = await run_ruse_generator_flow(person_API_key, "A statement.");
    expect({ outcome, requests_sent: message_requests().length }).toEqual({
      outcome: { status: "retries_exhausted" },
      requests_sent: 3,
    });
  });

  test("The reply is hidden behind the thinking-time wait and the \"Show me\" gate", async () => {
    const conversation_id = next_conversation_id();
    const reply_words = "The words behind the gate.";
    await converse({ conversation_id, answers: [answer_message({ content: [text_block(reply_words)] })] });
    const view = await open_conversation_page(conversation_id);
    await wait_until(() => {
      expect(view.mount_point.querySelector("[data-waiting-kind=\"ready\"]")).not.toBeNull();
    });
    const shown_before_the_gate = view.mount_point.textContent?.includes(reply_words) ?? false;
    const gate_offered = !query_required<HTMLButtonElement>(document, ".fixed-action-reveal").hidden;
    await reveal_reply(view);
    const shown_after_the_gate = view.mount_point.textContent?.includes(reply_words) ?? false;
    expect({ shown_before_the_gate, gate_offered, shown_after_the_gate }).toEqual({
      shown_before_the_gate: false,
      gate_offered: true,
      shown_after_the_gate: true,
    });
  });

  test("The tool loop's round-trips run inside the thinking-time wait", async () => {
    const conversation_id = next_conversation_id();
    await store_conversation(conversation_id);
    let release_the_second_round: () => void = () => undefined;
    const second_round_released = new Promise<void>((resolve) => {
      release_the_second_round = resolve;
    });
    queue_answers(
      answer_message({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "notebook_page_titles")] }),
      async () => {
        await second_round_released;
        return JSON_response(message_of({ content: [text_block("The final words.")] }));
      },
    );
    const intent = find_intent_by_id("discuss");
    if (!intent) throw new Error("no intent named discuss");
    start_conversation_turn({
      api_key: person_API_key,
      conversation_id,
      intent,
      user_prompt: "A question.",
      documents: [],
    });
    const registered = registered_conversation_turn(conversation_id);
    await wait_until(() => {
      expect(message_requests()).toHaveLength(2);
    });
    const during_the_second_round = { settled: registered?.settled, stored_turns: (await stored_turns_of(conversation_id)).length };
    release_the_second_round();
    await registered?.result;
    expect(during_the_second_round).toEqual({ settled: false, stored_turns: 0 });
  });

  test("Only the final text is stored", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      answers: [
        answer_message({
          stop_reason: "tool_use",
          content: [text_block("Let me look."), tool_use_block("toolu_1", "notebook_page_titles")],
        }),
        answer_message({ content: [text_block("The final words.")] }),
      ],
    });
    const [turn] = await stored_turns_of(conversation_id);
    expect(reply_text_of_transcript(turn?.messages ?? [])).toBe("The final words.");
  });

  test("Only the final text is revealed", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      answers: [
        answer_message({
          stop_reason: "tool_use",
          content: [text_block("Let me look."), tool_use_block("toolu_1", "notebook_page_titles")],
        }),
        answer_message({ content: [text_block("The final words.")] }),
      ],
    });
    const view = await open_conversation_page(conversation_id);
    await reveal_reply(view);
    expect(query_required<HTMLElement>(view.mount_point, ".otis-reply").textContent?.trim()).toBe("The final words.");
  });
});

const dropped_thinking_block = { type: "dropped_thinking_block", path: "messages[1].content[0]", reason: "prefix_mismatch" };

function thinking_binding_of(request: Wire_request): { beta_header_names_it: boolean; prefix_mismatch_behavior: unknown } {
  const binding = (request.body as Wire_body).thinking?.block_binding as { prefix_mismatch_behavior?: unknown } | undefined;
  return {
    beta_header_names_it: (request.headers.get("anthropic-beta") ?? "").split(",").includes("thinking-binding-controls-2026-08-01"),
    prefix_mismatch_behavior: binding?.prefix_mismatch_behavior,
  };
}

function cache_marker_of(TTL: Cache_TTL): Cache_control {
  return { type: "ephemeral", ttl: TTL };
}

const earlier_turn_with_thinking: Message_param[] = [
  user_message("An earlier prompt."),
  {
    role: "assistant",
    content: [
      { type: "thinking", thinking: "", signature: opaque_base64("earlier", 100) },
      { type: "text", text: "An earlier reply." },
    ],
  },
];

describe("The conversation check", () => {
  test("The app keeps the prefix intact by never rebuilding a message", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      user_prompt: "The first prompt.",
      answers: [
        answer_message({
          content: [{ type: "thinking", thinking: "", signature: opaque_base64("prefix", 80) }, text_block("The first reply.")],
        }),
      ],
    });
    await converse({ conversation_id, user_prompt: "The second prompt." });
    const [first_turn] = await stored_turns_of(conversation_id);
    const first_turn_messages = first_turn?.messages ?? [];
    expect(sent_message_body(1).messages.slice(1, 1 + first_turn_messages.length)).toEqual(first_turn_messages);
  });

  test("The recall message is appended", async () => {
    const conversation_id = next_conversation_id();
    await write_person_information("The first notes about the person.");
    await converse({ conversation_id, user_prompt: "The first prompt." });
    await write_person_information("The revised notes about the person.");
    await converse({ conversation_id, user_prompt: "The second prompt." });
    expect(sent_message_body(1).messages.map((message) => is_recall_message(message))).toEqual([
      false,
      true,
      false,
      false,
      true,
      false,
    ]);
  });

  test("The recall message is stored", async () => {
    const conversation_id = next_conversation_id();
    await write_person_information("The notes about the person.");
    await converse({ conversation_id });
    const [turn] = await stored_turns_of(conversation_id);
    const stored_first_message = turn?.messages[0];
    expect({
      stored_first_message_is_the_recall_message: stored_first_message ? is_recall_message(stored_first_message) : false,
      equals_the_message_that_was_sent: JSON.stringify(stored_first_message) === JSON.stringify(sent_message_body().messages[1]),
    }).toEqual({ stored_first_message_is_the_recall_message: true, equals_the_message_that_was_sent: true });
  });

  test("Every replaying request carries `thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: \"drop_block\"`", async () => {
    write_stored_api_key(person_API_key);
    await converse({ conversation_id: next_conversation_id() });
    await send_meet_otis_message();
    expect(message_requests().map(thinking_binding_of)).toEqual([
      { beta_header_names_it: true, prefix_mismatch_behavior: "drop_block" },
      { beta_header_names_it: true, prefix_mismatch_behavior: "drop_block" },
    ]);
  });

  test("After a persona or tool-description edit between deploys", async () => {
    const tool = custom_tool_of("an_edited_tool");
    queue_answers(answer_message());
    await run_otis_turn(
      run_otis_turn_options_of({ replayed_turns: earlier_turn_with_thinking, tool_bundles: [{ tools: [tool], dispatch: accepting_dispatch }] }),
    );
    queue_answers(answer_message({ input_transformations: [dropped_thinking_block] }));
    const outcome = await run_otis_turn(
      run_otis_turn_options_of({
        prose_layers: { character: "An edited persona.", intent: "A test intent.", notebook_stance: "A test stance." },
        replayed_turns: earlier_turn_with_thinking,
        tool_bundles: [{ tools: [{ ...tool, description: "An edited description." }], dispatch: accepting_dispatch }],
      }),
    );
    const [before, after] = [sent_message_body(0), sent_message_body(1)];
    expect({
      prefix_changed: JSON.stringify([before.system, before.tools]) !== JSON.stringify([after.system, after.tools]),
      binding_on_the_changed_request: thinking_binding_of(sent_request(1)).prefix_mismatch_behavior,
      outcome: outcome.status,
    }).toEqual({ prefix_changed: true, binding_on_the_changed_request: "drop_block", outcome: "reply_ready" });
  });

  test("After an interface-language change mid-conversation through the language hint", async () => {
    const conversation_id = next_conversation_id();
    write_language("english");
    await converse({ conversation_id });
    write_language("deutsch");
    const result = await converse({ conversation_id, answers: [answer_message({ input_transformations: [dropped_thinking_block] })] });
    const [before, after] = [sent_message_body(0), sent_message_body(1)];
    expect({
      system_changed: before.system?.[0]?.text !== after.system?.[0]?.text,
      binding_on_the_changed_request: thinking_binding_of(sent_request(1)).prefix_mismatch_behavior,
      result: result.kind,
    }).toEqual({ system_changed: true, binding_on_the_changed_request: "drop_block", result: "reply_ready" });
  });

  test("The response's `input_transformations`, which reports each drop, is recorded in the diagnostics log", async () => {
    vi.stubEnv("MODE", "production");
    queue_answers(answer_message({ input_transformations: [dropped_thinking_block] }));
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    await wait_until(async () => {
      expect(await read_browser_log_as_markdown()).toContain("model ←");
    });
    expect(await read_browser_log_as_markdown()).toMatch(
      /"input_transformations": \[\s*\{\s*"type": "dropped_thinking_block"/,
    );
  });

  test("The response's `input_transformations`, which reports each drop, appears on the browser console", async () => {
    set_logging_enabled(true);
    queue_answers(answer_message({ input_transformations: [dropped_thinking_block] }));
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    expect(
      console_warn_spy.mock.calls
        .filter((call) => call[0] === "[otis:tool-turn]")
        .map((call) => call[2]),
    ).toEqual([{ input_transformations: [dropped_thinking_block] }]);
  });
});

describe("Caching", () => {
  test("Caching is configurable by the person", async () => {
    const view = await render_technical_config();
    choose_option(view.cache_select, "5m");
    const after_choosing_5_minutes = { enabled: read_cache_enabled(), TTL: read_cache_TTL() };
    choose_option(view.cache_select, "no_caching");
    const after_choosing_no_caching = { enabled: read_cache_enabled(), TTL: read_cache_TTL() };
    expect([after_choosing_5_minutes, after_choosing_no_caching]).toEqual([
      { enabled: true, TTL: "5m" },
      { enabled: false, TTL: "5m" },
    ]);
  });

  test("`cache_enabled` (bool) and `cache_TTL` (`\"5m\" | \"1h\"`, `Cache_TTL`) are two independent localStorage entries", () => {
    write_cache_enabled(false);
    write_cache_TTL("5m");
    expect({
      [cache_enabled_storage_key]: localStorage.getItem(cache_enabled_storage_key),
      [cache_TTL_storage_key]: localStorage.getItem(cache_TTL_storage_key),
    }).toEqual({ [cache_enabled_storage_key]: "false", [cache_TTL_storage_key]: "5m" });
  });

  test("`cache_enabled` has its own read/write pair", () => {
    const read_back: boolean[] = [];
    for (const enabled of [false, true]) {
      write_cache_enabled(enabled);
      read_back.push(read_cache_enabled());
    }
    expect(read_back).toEqual([false, true]);
  });

  test("`cache_TTL` has its own read/write pair", () => {
    const read_back: Cache_TTL[] = [];
    for (const TTL of ["5m", "1h"] as const) {
      write_cache_TTL(TTL);
      read_back.push(read_cache_TTL());
    }
    expect(read_back).toEqual(["5m", "1h"]);
  });

  test("`Cache_TTL` is derived from the SDK's own `Cache_control[\"ttl\"]`", () => {
    expectTypeOf<Cache_TTL>().toEqualTypeOf<NonNullable<Cache_control["ttl"]>>();
  });

  test("`Otis_reasoning_effort` is derived from `Output_config[\"effort\"]`", () => {
    expectTypeOf<Otis_reasoning_effort>().toEqualTypeOf<NonNullable<Output_config["effort"]>>();
  });

  test("Changing `cache_enabled` leaves `cache_TTL` unchanged", () => {
    write_cache_TTL("5m");
    write_cache_enabled(false);
    write_cache_enabled(true);
    expect(read_cache_TTL()).toBe("5m");
  });

  test("Changing `cache_TTL` leaves `cache_enabled` unchanged", () => {
    write_cache_enabled(false);
    write_cache_TTL("5m");
    write_cache_TTL("1h");
    expect(read_cache_enabled()).toBe(false);
  });

  test("Switching caching off and back on preserves whichever TTL was last chosen", async () => {
    const first_view = await render_technical_config();
    choose_option(first_view.cache_select, "5m");
    choose_option(first_view.cache_select, "no_caching");
    write_cache_enabled(true);
    first_view.mount_point.remove();
    const second_view = await render_technical_config();
    expect(second_view.cache_select.value).toBe("5m");
  });

  test("The default of `cache_enabled` is `enabled`", () => {
    expect(read_cache_enabled()).toBe(true);
  });

  test("The default of `cache_TTL` is `\"1h\"`", () => {
    expect(read_cache_TTL()).toBe("1h");
  });

  test("The technical config page merges the two entries into one three-way dropdown", async () => {
    const view = await render_technical_config();
    const strings = current_UI_strings().technical_config;
    expect(Array.from(view.cache_select.options, (option) => [option.value, option.textContent])).toEqual([
      ["5m", strings.cache_option_5m],
      ["1h", strings.cache_option_1h],
      ["no_caching", strings.cache_option_no_caching],
    ]);
  });

  test("`run_otis_turn` reads both settings fresh on every turn", async () => {
    const requests: Message_create_params[] = [];
    const run_tool_turn: typeof run_otis_tool_turn = async (...run_arguments) => {
      requests.push(run_arguments[1]);
      return { status: "context_exhausted" };
    };
    write_cache_TTL("1h");
    await run_otis_turn(run_otis_turn_options_of(), run_tool_turn);
    write_cache_TTL("5m");
    await run_otis_turn(run_otis_turn_options_of(), run_tool_turn);
    expect(requests.map((request) => request.cache_control)).toEqual([cache_marker_of("1h"), cache_marker_of("5m")]);
  });

  test("`run_otis_turn` hands both settings to `assemble_otis_prompt`", async () => {
    const requests: Message_create_params[] = [];
    const run_tool_turn: typeof run_otis_tool_turn = async (...run_arguments) => {
      requests.push(run_arguments[1]);
      return { status: "context_exhausted" };
    };
    write_cache_TTL("5m");
    write_cache_enabled(false);
    await run_otis_turn(run_otis_turn_options_of(), run_tool_turn);
    write_cache_enabled(true);
    await run_otis_turn(run_otis_turn_options_of(), run_tool_turn);
    expect(requests.map((request) => request.cache_control)).toEqual([undefined, cache_marker_of("5m")]);
  });

  test("When caching is enabled, `assemble_otis_prompt` stamps `{ type: \"ephemeral\", ttl: cache_TTL }` on the stable-prefix marker", () => {
    const stamped = (["5m", "1h"] as const).map((cache_TTL) => {
      const system_blocks = assemble_otis_prompt(prompt_input_of({ cache_enabled: true, cache_TTL })).system as Text_block_param[];
      return system_blocks[system_blocks.length - 1]?.cache_control;
    });
    expect(stamped).toEqual([cache_marker_of("5m"), cache_marker_of("1h")]);
  });

  test("When caching is enabled, `assemble_otis_prompt` stamps `{ type: \"ephemeral\", ttl: cache_TTL }` on the travelling marker", () => {
    const stamped = (["5m", "1h"] as const).map(
      (cache_TTL) => assemble_otis_prompt(prompt_input_of({ cache_enabled: true, cache_TTL })).cache_control,
    );
    expect(stamped).toEqual([cache_marker_of("5m"), cache_marker_of("1h")]);
  });

  test("The conversation prefix is append-only within a conversation", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      user_prompt: "The first prompt.",
      answers: [answer_message({ content: [text_block("The first reply.")] })],
    });
    await converse({ conversation_id, user_prompt: "The second prompt." });
    const first_messages = sent_message_body(0).messages;
    expect(sent_message_body(1).messages.slice(0, first_messages.length + 1)).toEqual([
      ...first_messages,
      { role: "assistant", content: [text_block("The first reply.")] },
    ]);
  });

  test("The travelling marker reads the whole replayed conversation from cache on every turn", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id });
    await converse({ conversation_id });
    expect({
      top_level_markers: [sent_message_body(0).cache_control, sent_message_body(1).cache_control],
      markers_inside_messages: JSON.stringify([sent_message_body(0).messages, sent_message_body(1).messages]).includes("cache_control"),
    }).toEqual({ top_level_markers: [cache_marker_of("1h"), cache_marker_of("1h")], markers_inside_messages: false });
  });

  test("The conversation prefix moves only at a deploy boundary", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id });
    await converse({ conversation_id });
    const [first, second] = [sent_message_body(0), sent_message_body(1)];
    expect({
      system_and_tools_unchanged: JSON.stringify([first.system, first.tools]) === JSON.stringify([second.system, second.tools]),
      carries_tools: (first.tools ?? []).length > 0,
    }).toEqual({ system_and_tools_unchanged: true, carries_tools: true });
  });

  test("When caching is disabled, both markers are omitted outright", () => {
    const request = assemble_otis_prompt(prompt_input_of({ cache_enabled: false }));
    const system_blocks = request.system as Text_block_param[];
    expect(["cache_control" in request, "cache_control" in (system_blocks[0] ?? {})]).toEqual([false, false]);
  });

  test("When caching is disabled, there is no cache write on that request", async () => {
    write_cache_enabled(false);
    await converse({ conversation_id: next_conversation_id() });
    const body = sent_message_body();
    expect(["cache_control" in body, JSON.stringify(body.system).includes("cache_control")]).toEqual([false, false]);
  });

  test("When caching is disabled, there is no cache read on that request", async () => {
    write_cache_enabled(false);
    await converse({ conversation_id: next_conversation_id() });
    expect(JSON.stringify(sent_message_body()).includes("cache_control")).toBe(false);
  });

  test("A cache setting changed mid-conversation applies from the next turn on", async () => {
    const conversation_id = next_conversation_id();
    write_cache_TTL("1h");
    await converse({ conversation_id });
    write_cache_TTL("5m");
    await converse({ conversation_id });
    expect([sent_message_body(0).cache_control, sent_message_body(1).cache_control]).toEqual([
      cache_marker_of("1h"),
      cache_marker_of("5m"),
    ]);
  });

  test("The token and cost interpretation reads each response's own usage breakdown rather than assuming a TTL", () => {
    write_cache_TTL("5m");
    const written_at_1h = usage_of({
      cache_creation_input_tokens: 1000,
      cache_creation: { ephemeral_1h_input_tokens: 1000, ephemeral_5m_input_tokens: 0 },
    });
    expect(weighted_cache_creation_tokens(written_at_1h)).toBe(1000 * cache_creation_1h_multiplier);
  });

  test("Every response is priced by the TTL that wrote its cache", () => {
    const rate = input_price_per_million(priced_model_id);
    const actual_input_usd_of = (breakdown: { ephemeral_1h_input_tokens: number; ephemeral_5m_input_tokens: number }): number => {
      const cost = compute_record_cost(
        usage_record_of({ usage: { cache_creation_input_tokens: 1_000_000, cache_creation: breakdown } }),
      );
      if (!cost.priced) throw new Error("the model has no price");
      return cost.actual_input_usd;
    };
    const written_at_5m = actual_input_usd_of({ ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 1_000_000 });
    const written_at_1h = actual_input_usd_of({ ephemeral_1h_input_tokens: 1_000_000, ephemeral_5m_input_tokens: 0 });
    expect([written_at_5m, written_at_1h].map((usd) => Math.round((usd / rate) * 1e9) / 1e9)).toEqual([
      cache_creation_5m_multiplier,
      cache_creation_1h_multiplier,
    ]);
  });
});

const aggregate_field_names = [
  "actual_input_usd",
  "baseline_input_usd",
  "cache_creation_tokens",
  "cache_read_tokens",
  "hit_rate",
  "input_tokens",
  "output_tokens",
  "request_count",
  "savings_percentage",
  "total_usd",
  "unpriced_request_count",
];

function fail_every_storage_write(): void {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
}

function rounded(value: number): number {
  return Number(value.toFixed(12));
}

describe("Token usage tracking", () => {
  test("`record_model_usage` records every response's `usage` block verbatim", () => {
    const usage = Object.assign(
      usage_of({
        input_tokens: 11,
        output_tokens: 13,
        cache_creation_input_tokens: 17,
        cache_read_input_tokens: 19,
        cache_creation: { ephemeral_1h_input_tokens: 4, ephemeral_5m_input_tokens: 13 },
        service_tier: "priority",
      }),
      { a_field_of_a_later_SDK: { nested: true } },
    );
    record_model_usage(message_of({ usage }), { purpose: "test", round: 0 });
    expect(read_usage_records().map((record) => record.usage)).toEqual([usage]);
  });

  test("`request_otis_reply` calls `record_model_usage` right after it logs the response", async () => {
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request());
    expect(call_trace.events.filter((event) => event === "log_model_response" || event === "record_model_usage")).toEqual([
      "log_model_response",
      "record_model_usage",
    ]);
  });

  test("`run_otis_tool_turn` calls `record_model_usage` right after it logs the response", async () => {
    queue_answers(answer_message());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    expect(call_trace.events.filter((event) => event === "log_model_response" || event === "record_model_usage")).toEqual([
      "log_model_response",
      "record_model_usage",
    ]);
  });

  test("`call_model` calls `record_model_usage` right after it logs the response", async () => {
    queue_answers(answer_message());
    await call_model(person_API_key, single_call_options());
    expect(call_trace.events.filter((event) => event === "log_model_response" || event === "record_model_usage")).toEqual([
      "log_model_response",
      "record_model_usage",
    ]);
  });

  test("A failure anywhere in the recording path is caught and reported via `console.warn`", () => {
    // Only a hand edit or an interrupted write leaves a ledger that cannot be parsed, so it is stored directly.
    localStorage.setItem(usage_records_storage_key, "this is not JSON");
    record_model_usage(message_of(), { purpose: "test", round: 0 });
    expect(console_warn_spy.mock.calls.map((call) => call[0])).toEqual(["record_model_usage failed"]);
  });

  test("A localStorage quota error on the write is caught and reported via `console.warn`", () => {
    fail_every_storage_write();
    record_model_usage(message_of(), { purpose: "test", round: 0 });
    expect(
      console_warn_spy.mock.calls.map((call) => [call[0], call[1] instanceof DOMException ? call[1].name : call[1]]),
    ).toEqual([["record_model_usage failed", "QuotaExceededError"]]);
  });

  test("A recording failure does not affect the turn it observes", async () => {
    fail_every_storage_write();
    queue_answers(answer_message(), answer_message(), answer_message());
    const statuses = [
      (await request_otis_reply(person_API_key, plain_request())).status,
      (await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch)).status,
      (await call_model(person_API_key, single_call_options())).status,
    ];
    expect(statuses).toEqual(["reply_ready", "reply_ready", "message_ready"]);
  });

  test("`request_otis_reply` accepts an optional `usage_context` (`{ purpose, conversation_id? }`)", async () => {
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request(), { purpose: "a_custom_purpose", conversation_id: "conversation_x" });
    expect(read_usage_records().map((record) => [record.purpose, record.conversation_id])).toEqual([
      ["a_custom_purpose", "conversation_x"],
    ]);
  });

  test("`run_otis_tool_turn` accepts an optional `usage_context` (`{ purpose, conversation_id? }`)", async () => {
    queue_answers(answer_message());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch, {
      purpose: "a_custom_purpose",
      conversation_id: "conversation_x",
    });
    expect(read_usage_records().map((record) => [record.purpose, record.conversation_id])).toEqual([
      ["a_custom_purpose", "conversation_x"],
    ]);
  });

  test("`call_model` accepts an optional `usage_context` (`{ purpose, conversation_id? }`)", async () => {
    queue_answers(answer_message());
    await call_model(person_API_key, single_call_options(), { purpose: "a_custom_purpose", conversation_id: "conversation_x" });
    expect(read_usage_records().map((record) => [record.purpose, record.conversation_id])).toEqual([
      ["a_custom_purpose", "conversation_x"],
    ]);
  });

  test("When `usage_context` is omitted, `request_otis_reply` applies the fallback purpose `single_shot`", async () => {
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request());
    expect(read_usage_records().map((record) => record.purpose)).toEqual(["single_shot"]);
  });

  test("When `usage_context` is omitted, `run_otis_tool_turn` applies the fallback purpose `tool_turn`", async () => {
    queue_answers(answer_message());
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    expect(read_usage_records().map((record) => record.purpose)).toEqual(["tool_turn"]);
  });

  test("When `usage_context` is omitted, `call_model` applies the fallback purpose `call_model`", async () => {
    queue_answers(answer_message());
    await call_model(person_API_key, single_call_options());
    expect(read_usage_records().map((record) => record.purpose)).toEqual(["call_model"]);
  });

  test("The conversation turn passes `conversation_turn` with its `conversation_id`", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id });
    expect(read_usage_records().map((record) => [record.purpose, record.conversation_id])).toEqual([
      ["conversation_turn", conversation_id],
    ]);
  });

  test("meet-Otis passes `meet_otis`", async () => {
    write_stored_api_key(person_API_key);
    await send_meet_otis_message();
    expect(read_usage_records().map((record) => [record.purpose, "conversation_id" in record])).toEqual([
      ["meet_otis", false],
    ]);
  });

  test("The sort proposal passes `sort_proposal` with its `conversation_id`", async () => {
    const call = vi.fn<typeof call_model>(async () => ({ status: "request_failed", detail: "Not needed." }));
    const conversation = stored_conversation_of("conversation_to_sort");
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English", call);
    expect(first_call_of(call)[2]).toEqual({ purpose: "sort_proposal", conversation_id: "conversation_to_sort" });
  });

  test("The side-calls default to `side_call` (`Side_call_shared_options.purpose`)", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_message({ content: [text_block("Something quiet.")] }));
    await build_thinking_visual_context().request_soundscape();
    expect(read_usage_records().map((record) => record.purpose)).toEqual(["side_call"]);
  });

  test("A record, `Usage_record`, holds the raw counts exactly as the SDK returned them", () => {
    const counts = { input_tokens: 123, output_tokens: 456, cache_creation_input_tokens: 78, cache_read_input_tokens: 9 };
    record_model_usage(message_of({ usage: counts }), { purpose: "test", round: 0 });
    expect(
      read_usage_records().map((record) => ({
        input_tokens: record.usage.input_tokens,
        output_tokens: record.usage.output_tokens,
        cache_creation_input_tokens: record.usage.cache_creation_input_tokens,
        cache_read_input_tokens: record.usage.cache_read_input_tokens,
      })),
    ).toEqual([counts]);
  });

  test("A `Usage_record` has the fields `{ recorded_at, purpose, conversation_id?, round, model, message_id, usage }`", () => {
    record_model_usage(message_of({ id: "msg_7", model: "a_model" }), { purpose: "test", conversation_id: "conversation_7", round: 2 });
    record_model_usage(message_of(), { purpose: "test", round: 0 });
    expect(read_usage_records().map((record) => Object.keys(record))).toEqual([
      ["recorded_at", "purpose", "conversation_id", "round", "model", "message_id", "usage"],
      ["recorded_at", "purpose", "round", "model", "message_id", "usage"],
    ]);
  });

  test("Records are appended without a cap", () => {
    for (let index = 0; index < 1200; index += 1) {
      append_usage_record({ ...usage_record_of(), message_id: `msg_${index}` });
    }
    record_model_usage(message_of({ id: "msg_new" }), { purpose: "test", round: 0 });
    const message_ids = read_usage_records().map((record) => record.message_id);
    expect({ count: message_ids.length, oldest: message_ids[0], newest: message_ids[message_ids.length - 1] }).toEqual({
      count: 1201,
      oldest: "msg_0",
      newest: "msg_new",
    });
  });

  test("`record_model_usage` prints a one-line `[usage]` console verdict per response", () => {
    record_model_usage(message_of(), { purpose: "test", round: 0 });
    record_model_usage(message_of(), { purpose: "test", round: 1 });
    expect(usage_lines().map((line) => /^\[usage\][^\n]*$/.test(line))).toEqual([true, true]);
  });

  test("The `[usage]` console verdict shows the four flat token counts", () => {
    record_model_usage(
      message_of({ usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 30, cache_creation_input_tokens: 20 } }),
      { purpose: "test", round: 0 },
    );
    const [line] = usage_lines();
    expect(["in=100", "out=50", "cache_read=30", "cache_creation=20"].map((part) => line?.includes(part))).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  test("The `[usage]` console verdict shows the cache hit rate (`cache_read / (input + cache_read + cache_creation)`)", () => {
    record_model_usage(
      message_of({ usage: { input_tokens: 100, cache_read_input_tokens: 300, cache_creation_input_tokens: 100 } }),
      { purpose: "test", round: 0 },
    );
    expect(usage_lines()[0]).toContain("hit_rate=60.0%");
  });

  test("The `[usage]` console verdict shows the input-side delta between the actual bill and the uncached counterfactual", () => {
    record_model_usage(
      message_of({
        usage: {
          input_tokens: 100,
          cache_read_input_tokens: 300,
          cache_creation_input_tokens: 100,
          cache_creation: { ephemeral_1h_input_tokens: 100, ephemeral_5m_input_tokens: 0 },
        },
      }),
      { purpose: "test", round: 0 },
    );
    const delta = 100 + 100 * cache_creation_1h_multiplier + 300 * cache_read_multiplier - (100 + 300 + 100);
    expect(usage_lines()[0]).toContain(`Δinput=${delta.toFixed(1)}`);
  });

  test("The `[usage]` console verdict shows a `cold` marker whenever `cache_read_input_tokens` is 0", () => {
    record_model_usage(message_of({ usage: { cache_read_input_tokens: 0 } }), { purpose: "test", round: 0 });
    record_model_usage(message_of({ usage: { cache_read_input_tokens: 30 } }), { purpose: "test", round: 1 });
    expect(usage_lines().map((line) => /\bcold$/.test(line))).toEqual([true, false]);
  });

  test("Interpretation is computed only at report time and is never stored", () => {
    record_model_usage(message_of({ usage: { input_tokens: 100, cache_read_input_tokens: 300 } }), { purpose: "test", round: 0 });
    const ledger_before_the_report = localStorage.getItem(usage_records_storage_key);
    otis_console().usage_report();
    const [stored_record] = JSON.parse(ledger_before_the_report ?? "[]") as Record<string, unknown>[];
    expect({
      stored_fields: Object.keys(stored_record ?? {}),
      ledger_unchanged_by_the_report: localStorage.getItem(usage_records_storage_key) === ledger_before_the_report,
    }).toEqual({
      stored_fields: ["recorded_at", "purpose", "round", "model", "message_id", "usage"],
      ledger_unchanged_by_the_report: true,
    });
  });

  test("Interpretation is computed from `model_prices`, a USD-per-million-token price table, and the cache multipliers", () => {
    const input_rate = input_price_per_million(priced_model_id) / 1_000_000;
    const output_rate = output_price_per_million(priced_model_id) / 1_000_000;
    const cost = compute_record_cost(
      usage_record_of({
        usage: {
          input_tokens: 1000,
          output_tokens: 200,
          cache_read_input_tokens: 3000,
          cache_creation_input_tokens: 400,
          cache_creation: { ephemeral_1h_input_tokens: 100, ephemeral_5m_input_tokens: 300 },
        },
      }),
    );
    if (!cost.priced) throw new Error("the model has no price");
    expect([cost.actual_input_usd, cost.baseline_input_usd, cost.output_usd].map(rounded)).toEqual(
      [
        (1000 + 100 * cache_creation_1h_multiplier + 300 * cache_creation_5m_multiplier + 3000 * cache_read_multiplier) * input_rate,
        (1000 + 3000 + 400) * input_rate,
        200 * output_rate,
      ].map(rounded),
    );
  });

  test("`model_prices` is matched to a record's model id by prefix", () => {
    const is_priced = (model_id: string): boolean => compute_record_cost(usage_record_of({ model: model_id })).priced;
    expect({
      exact_id: is_priced(priced_model_id),
      id_with_a_dated_suffix: is_priced(`${priced_model_id}-20260101`),
      id_with_the_prefix_in_the_middle: is_priced(`x-${priced_model_id}`),
    }).toEqual({ exact_id: true, id_with_a_dated_suffix: true, id_with_the_prefix_in_the_middle: false });
  });

  test("The catalog lookup `missing_configured_model_ids` matches model ids by prefix", () => {
    expect([
      missing_configured_model_ids([auxiliary_model], [`${auxiliary_model}-20260101`]),
      missing_configured_model_ids([auxiliary_model], [`x-${auxiliary_model}`]),
    ]).toEqual([[], [auxiliary_model]]);
  });

  test("A model that `model_prices` does not match contributes token counts but no USD", () => {
    const priced_record = usage_record_of({ usage: { input_tokens: 1000, output_tokens: 100 } });
    const unpriced_record = usage_record_of({ model: "a_model_without_a_price", usage: { input_tokens: 5000, output_tokens: 500 } });
    const aggregate = aggregate_usage_records([priced_record, unpriced_record]);
    expect({
      input_tokens: aggregate.input_tokens,
      output_tokens: aggregate.output_tokens,
      unpriced_request_count: aggregate.unpriced_request_count,
      total_usd: aggregate.total_usd,
    }).toEqual({
      input_tokens: 6000,
      output_tokens: 600,
      unpriced_request_count: 1,
      total_usd: aggregate_usage_records([priced_record]).total_usd,
    });
  });

  test("`cache_read_multiplier` is 0.1, the same regardless of which TTL wrote the entry it hit", () => {
    const rate = input_price_per_million(priced_model_id);
    const read_billed_at_when_written_at = (breakdown: NonNullable<Usage["cache_creation"]>): number => {
      const usage = usage_of({
        input_tokens: 0,
        cache_read_input_tokens: 1_000_000,
        cache_creation_input_tokens: 500_000,
        cache_creation: breakdown,
      });
      const cost = compute_record_cost(usage_record_of({ usage }));
      if (!cost.priced) throw new Error("the model has no price");
      const creation_part_of_the_bill = weighted_cache_creation_tokens(usage) * (rate / 1_000_000);
      return Math.round(((cost.actual_input_usd - creation_part_of_the_bill) / rate) * 1e9) / 1e9;
    };
    expect({
      multiplier: cache_read_multiplier,
      read_billed_at: [
        read_billed_at_when_written_at({ ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 500_000 }),
        read_billed_at_when_written_at({ ephemeral_1h_input_tokens: 500_000, ephemeral_5m_input_tokens: 0 }),
      ],
    }).toEqual({ multiplier: 0.1, read_billed_at: [0.1, 0.1] });
  });

  test("`cache_creation_1h_multiplier` is 2.0", () => {
    expect(cache_creation_1h_multiplier).toBe(2.0);
  });

  test("`cache_creation_5m_multiplier` is 1.25", () => {
    expect(cache_creation_5m_multiplier).toBe(1.25);
  });

  test("A cache write's own TTL, not a blanket assumption, decides which multiplier applies", () => {
    const weight_of = (ephemeral_1h_input_tokens: number, ephemeral_5m_input_tokens: number): number =>
      weighted_cache_creation_tokens(
        usage_of({
          cache_creation_input_tokens: ephemeral_1h_input_tokens + ephemeral_5m_input_tokens,
          cache_creation: { ephemeral_1h_input_tokens, ephemeral_5m_input_tokens },
        }),
      );
    expect([weight_of(0, 1000), weight_of(1000, 0), weight_of(600, 400)]).toEqual([
      1000 * cache_creation_5m_multiplier,
      1000 * cache_creation_1h_multiplier,
      600 * cache_creation_1h_multiplier + 400 * cache_creation_5m_multiplier,
    ]);
  });

  test("The response's `usage.cache_creation` breakdown (`ephemeral_1h_input_tokens` / `ephemeral_5m_input_tokens`) is the source of truth for a cache write's TTL", () => {
    const disagreeing_usage = usage_of({
      cache_creation_input_tokens: 1000,
      cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 1000 },
    });
    expect(weighted_cache_creation_tokens(disagreeing_usage)).toBe(1000 * cache_creation_5m_multiplier);
  });

  test("`weighted_cache_creation_tokens` reads the `usage.cache_creation` breakdown", () => {
    const breakdown_only_usage = usage_of({
      cache_creation_input_tokens: 0,
      cache_creation: { ephemeral_1h_input_tokens: 200, ephemeral_5m_input_tokens: 100 },
    });
    expect(weighted_cache_creation_tokens(breakdown_only_usage)).toBe(
      200 * cache_creation_1h_multiplier + 100 * cache_creation_5m_multiplier,
    );
  });

  test("The `[usage]` console verdict's delta uses the `usage.cache_creation` breakdown", () => {
    record_model_usage(
      message_of({
        usage: {
          input_tokens: 0,
          cache_creation_input_tokens: 1000,
          cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 1000 },
        },
      }),
      { purpose: "test", round: 0 },
    );
    const delta = 1000 * cache_creation_5m_multiplier - 1000;
    expect(usage_lines()[0]).toContain(`Δinput=+${delta.toFixed(1)}`);
  });

  test("`compute_record_cost` uses the `usage.cache_creation` breakdown", () => {
    const rate = input_price_per_million(priced_model_id);
    const cost = compute_record_cost(
      usage_record_of({
        usage: {
          cache_creation_input_tokens: 1_000_000,
          cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 1_000_000 },
        },
      }),
    );
    if (!cost.priced) throw new Error("the model has no price");
    expect(Math.round((cost.actual_input_usd / rate) * 1e9) / 1e9).toBe(cache_creation_5m_multiplier);
  });

  test("When a record has no breakdown at all, its flat `cache_creation_input_tokens` is treated as a 1h write", () => {
    expect(weighted_cache_creation_tokens(usage_of({ cache_creation_input_tokens: 1000, cache_creation: null }))).toBe(
      1000 * cache_creation_1h_multiplier,
    );
  });

  test("The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the hit-rate reporting", () => {
    const split_usage: Partial<Usage> = {
      input_tokens: 100,
      cache_read_input_tokens: 300,
      cache_creation_input_tokens: 100,
      cache_creation: { ephemeral_1h_input_tokens: 50, ephemeral_5m_input_tokens: 25 },
    };
    record_model_usage(message_of({ usage: split_usage }), { purpose: "test", round: 0 });
    expect({
      verdict_hit_rate_shown: usage_lines()[0]?.includes("hit_rate=60.0%"),
      aggregate_hit_rate: rounded(aggregate_usage_records([usage_record_of({ usage: split_usage })]).hit_rate),
    }).toEqual({ verdict_hit_rate_shown: true, aggregate_hit_rate: 0.6 });
  });

  test("The flat `cache_creation_input_tokens` / `cache_read_input_tokens` fields still drive the token-sum reporting", () => {
    const aggregate = aggregate_usage_records([
      usage_record_of({
        usage: {
          cache_read_input_tokens: 300,
          cache_creation_input_tokens: 100,
          cache_creation: { ephemeral_1h_input_tokens: 50, ephemeral_5m_input_tokens: 25 },
        },
      }),
    ]);
    expect({ cache_read_tokens: aggregate.cache_read_tokens, cache_creation_tokens: aggregate.cache_creation_tokens }).toEqual({
      cache_read_tokens: 300,
      cache_creation_tokens: 100,
    });
  });

  test("The token-sum reporting totals input tokens as the sum of `input_tokens`", () => {
    const rate = input_price_per_million(priced_model_id) / 1_000_000;
    const aggregate = aggregate_usage_records([
      usage_record_of({ usage: { input_tokens: 100, cache_creation_input_tokens: 200, cache_read_input_tokens: 300 } }),
    ]);
    expect({ baseline_input_usd: rounded(aggregate.baseline_input_usd), hit_rate: rounded(aggregate.hit_rate) }).toEqual({
      baseline_input_usd: rounded(600 * rate),
      hit_rate: 0.5,
    });
  });

  test("`otis.usage_report()` prints the per-conversation and overall aggregation", () => {
    append_usage_record(usage_record_of({ conversation_id: "conversation_a", usage: { input_tokens: 100, cache_read_input_tokens: 900 } }));
    append_usage_record(usage_record_of({ conversation_id: "conversation_b", usage: { input_tokens: 400, output_tokens: 80 } }));
    otis_console().usage_report();
    const [overall_table, conversation_table] = console_table_spy.mock.calls.map((call) => call[0] as Record<string, unknown>[]);
    expect({
      overall_fields: Object.keys(overall_table?.[0] ?? {}).sort(),
      overall_request_count: overall_table?.[0]?.request_count,
      conversation_ids: (conversation_table ?? []).map((row) => row.conversation_id),
    }).toEqual({ overall_fields: aggregate_field_names, overall_request_count: 2, conversation_ids: ["conversation_a", "conversation_b"] });
  });

  test("`otis.usage_report()` returns the summary object", () => {
    append_usage_record(usage_record_of({ conversation_id: "conversation_a", usage: { input_tokens: 100, cache_read_input_tokens: 900 } }));
    expect(otis_console().usage_report()).toEqual(build_usage_report(read_usage_records()));
  });

  test("`otis.usage_export()` returns the raw records as a JSON string", () => {
    append_usage_record(usage_record_of({ conversation_id: "conversation_a" }));
    const exported = otis_console().usage_export();
    expect({ is_a_string: typeof exported === "string", parsed: JSON.parse(String(exported)) }).toEqual({
      is_a_string: true,
      parsed: read_usage_records(),
    });
  });

  test("`otis.usage_reset()` clears the store", () => {
    append_usage_record(usage_record_of());
    otis_console().usage_reset();
    expect({ records: read_usage_records(), entry: localStorage.getItem(usage_records_storage_key) }).toEqual({
      records: [],
      entry: null,
    });
  });
});

function message_with_content(content: unknown): Message {
  return { ...message_of(), content } as unknown as Message;
}

async function traced_run<Result_type>(
  run: () => Promise<Result_type>,
): Promise<{ classifications: number; result: Result_type }> {
  call_trace.events.length = 0;
  const result = await run();
  return { classifications: call_trace.events.filter((event) => event === "classify_model_response").length, result };
}

describe("Response classification", () => {
  test("Two classifiers, `classify_model_response` and `classify_request_failure`, form the shared resolve layer for model calls", async () => {
    queue_answers(
      answer_message(declined_message_parts),
      answer_message(declined_message_parts),
      answer_message(declined_message_parts),
    );
    const from_the_single_shot_path = await request_otis_reply(person_API_key, plain_request());
    const from_the_tool_loop = await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    const from_call_model = await call_model(person_API_key, single_call_options());
    const classified = classify_model_response(message_of(declined_message_parts));
    expect([from_the_single_shot_path, from_the_tool_loop, from_call_model]).toEqual([classified, classified, classified]);
  });

  test("`classify_model_response(message)` reads only `stop_reason` / `stop_details`, never content", () => {
    const contents: unknown[] = [[], [text_block("Some words.")], [tool_use_block("toolu_1", "a_tool")], undefined];
    expect(contents.map((content) => classify_model_response(message_with_content(content)).status)).toEqual(
      contents.map(() => "completed"),
    );
  });

  test("`classify_model_response(message)` answers one of `completed`, `refused`, `truncated`, `context_exhausted`, `tool_use`, `pause`", () => {
    const stop_reasons: Stop_reason[] = [
      "end_turn",
      "stop_sequence",
      "refusal",
      "max_tokens",
      "model_context_window_exceeded",
      "tool_use",
      "pause_turn",
    ];
    expect(stop_reasons.map((stop_reason) => classify_model_response(message_of({ stop_reason })).status)).toEqual([
      "completed",
      "completed",
      "refused",
      "truncated",
      "context_exhausted",
      "tool_use",
      "pause",
    ]);
  });

  test("When the response has `stop_reason: \"refusal\"`, `classify_model_response` answers `refused`", () => {
    expect(classify_model_response(message_of({ stop_reason: "refusal" }))).toEqual({ status: "refused" });
  });

  test("`refused` carries the provider's `category` / `explanation` when present", () => {
    expect(classify_model_response(message_of(declined_message_parts))).toEqual({
      status: "refused",
      category: "cyber",
      explanation: "The request was declined.",
    });
  });

  test("A refusal is never retried", async () => {
    const creator = scripted_creator([message_of(declined_message_parts)], { repeat_last: true });
    await drive_tool_loop(creator.create_message, [], unexpected_dispatch);
    const call = vi.fn<typeof call_model>(async () => ({ status: "refused" }));
    const outcome = await run_ruse_generator_flow(person_API_key, "A statement.", call);
    expect({ tool_loop_calls: creator.calls.length, ruse_flow_calls: call.mock.calls.length, ruse_flow_outcome: outcome }).toEqual({
      tool_loop_calls: 1,
      ruse_flow_calls: 1,
      ruse_flow_outcome: { status: "refused" },
    });
  });

  test("A refusal is detected once in `classify_model_response` and interpreted per caller", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(
      answer_message(declined_message_parts),
      answer_message(declined_message_parts),
      answer_message(declined_message_parts),
    );
    const side_call = await traced_run(() =>
      request_side_call({ model: auxiliary_model, instruction: "Say something.", max_tokens: 100 }),
    );
    const tool_loop = await traced_run(() => run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch));
    const model_call = await traced_run(() => call_model(person_API_key, single_call_options()));
    expect({
      classifications: [side_call.classifications, tool_loop.classifications, model_call.classifications],
      interpretations: [side_call.result, tool_loop.result.status, model_call.result.status],
    }).toEqual({ classifications: [1, 1, 1], interpretations: [null, "refused", "refused"] });
  });

  test("If the server sends the stop reason `compaction`, `classify_model_response` throws from its default case", () => {
    expect(() => classify_model_response(message_of({ stop_reason: "compaction" }))).toThrow(/compaction/);
  });

  test("`classify_request_failure(caught_error)` classifies a thrown SDK call", () => {
    const caught_errors = [new Anthropic.APIConnectionError({ message: "Connection error." }), api_error_of(401), api_error_of(429), api_error_of(400)];
    expect(caught_errors.map((caught_error) => classify_request_failure(caught_error).status)).toEqual([
      "request_unreachable",
      "access_rejected",
      "provider_transient",
      "request_invalid",
    ]);
  });

  test("When the thrown error has no HTTP status (the CORS/offline signature)", async () => {
    const caught_errors: unknown[] = [
      new Anthropic.APIConnectionError({ message: "Connection error." }),
      new TypeError("Failed to fetch"),
      "a thrown string",
      undefined,
    ];
    queue_answers(answer_connection_failure());
    const failed_on_the_wire = await request_otis_reply(person_API_key, plain_request());
    expect([...caught_errors.map((caught_error) => classify_request_failure(caught_error).status), failed_on_the_wire.status]).toEqual([
      ...caught_errors.map(() => "request_unreachable"),
      "request_unreachable",
    ]);
  });

  test("When the HTTP status is 401 or 403, `classify_request_failure` answers `access_rejected`", () => {
    expect([401, 403].map((status) => classify_request_failure(api_error_of(status)).status)).toEqual([
      "access_rejected",
      "access_rejected",
    ]);
  });

  test("When the HTTP status is 429 or 5xx, `classify_request_failure` answers `provider_transient`", () => {
    const statuses = [429, 500, 502, 503, 504, 529, 599];
    expect(statuses.map((status) => classify_request_failure(api_error_of(status)).status)).toEqual(
      statuses.map(() => "provider_transient"),
    );
  });

  test("When the HTTP status is any other status, 400, 404, and 413 among them, `classify_request_failure` answers `request_invalid`", () => {
    const statuses = [400, 402, 404, 408, 409, 413, 422, 499];
    expect(statuses.map((status) => classify_request_failure(api_error_of(status)).status)).toEqual(
      statuses.map(() => "request_invalid"),
    );
  });

  test("Each classification of `classify_request_failure` carries `{http_status?, error_type?, message, request_id?}`", () => {
    expect({
      with_every_field: Object.keys(classify_request_failure(api_error_of(429, "rate_limit_error"))).sort(),
      without_a_status: Object.keys(classify_request_failure(new TypeError("Failed to fetch"))).sort(),
    }).toEqual({
      with_every_field: ["error_type", "http_status", "message", "request_id", "status"],
      without_a_status: ["message", "status"],
    });
  });

  test("The main turn (`drive_tool_loop`) resolves into a ready reply or one of the failure states", async () => {
    const throwing_creator = (caught_error: unknown): Message_creator => {
      return async () => {
        throw caught_error;
      };
    };
    const creators: Message_creator[] = [
      scripted_creator([message_of()]).create_message,
      scripted_creator([message_of(declined_message_parts)]).create_message,
      scripted_creator([message_of({ stop_reason: "max_tokens" })]).create_message,
      scripted_creator([message_of({ stop_reason: "model_context_window_exceeded" })]).create_message,
      scripted_creator([message_of({ content: [] })]).create_message,
      scripted_creator([message_of({ stop_reason: "tool_use", content: [tool_use_block("toolu_1", "a_tool")] })], {
        repeat_last: true,
      }).create_message,
      throwing_creator(api_error_of(401)),
      throwing_creator(new TypeError("Failed to fetch")),
    ];
    const statuses: string[] = [];
    for (const creator of creators) {
      statuses.push((await drive_tool_loop(creator, [], accepting_dispatch)).status);
    }
    expect(statuses).toEqual([
      "reply_ready",
      "refused",
      "reply_truncated",
      "context_exhausted",
      "reply_empty",
      "tool_rounds_exhausted",
      "access_rejected",
      "request_unreachable",
    ]);
  });

  test("The side-calls (`request_otis_reply` → `request_side_call`) map a refusal to their fallback", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_message(declined_message_parts));
    expect(await request_side_call({ model: auxiliary_model, instruction: "Say something.", max_tokens: 100 })).toBeNull();
  });

  test("When `stop_reason` is `\"model_context_window_exceeded\"`, `classify_model_response` answers `context_exhausted`", () => {
    expect(classify_model_response(message_of({ stop_reason: "model_context_window_exceeded" }))).toEqual({
      status: "context_exhausted",
    });
  });

  test("`classify_model_response` reads `stop_reason: \"model_context_window_exceeded\"` as a real discriminant", () => {
    expectTypeOf<"model_context_window_exceeded">().toExtend<Stop_reason>();
    expectTypeOf<Stop_reason>().not.toEqualTypeOf<string>();
    const exceeded: Message = message_of({ stop_reason: "model_context_window_exceeded" });
    expect(classify_model_response(exceeded).status).toBe("context_exhausted");
  });
});

function open_object_schema_paths(schema: unknown, path = "$"): string[] {
  if (typeof schema !== "object" || schema === null) return [];
  const record = schema as Record<string, unknown>;
  const own = record.type === "object" && record.additionalProperties !== false ? [path] : [];
  const nested = Object.entries(record).flatMap(([key, value]) => open_object_schema_paths(value, `${path}.${key}`));
  return [...own, ...nested];
}

async function custom_tools_of_the_main_turns(): Promise<Wire_tool[]> {
  write_stored_api_key(person_API_key);
  await converse({ conversation_id: next_conversation_id(), intent_id: "talked_about" });
  await send_meet_otis_message();
  return message_requests().flatMap((request) => custom_tools_of(request.body as Wire_body));
}

function web_search_result_block(encrypted_content: string): Record<string, unknown> {
  return {
    type: "web_search_tool_result",
    tool_use_id: "srvtoolu_1",
    content: [
      { type: "web_search_result", url: "https://example.test/", title: "A title", encrypted_content, page_age: null },
    ],
  };
}

const web_search_use_block = { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "something" } };

describe("Custom tools and structured outputs", () => {
  test("Custom tools are code-first", async () => {
    await converse({ conversation_id: next_conversation_id(), intent_id: "talked_about" });
    const definitions = (composed_bundle_sets[0] ?? []).flatMap((bundle) => bundle.tools);
    expect(sent_message_body().tools).toEqual(JSON.parse(JSON.stringify(definitions)));
  });

  test("The prompt-facing text of a custom tool is the tool `description`", async () => {
    const custom_tools = await custom_tools_of_the_main_turns();
    const offenders = custom_tools
      .filter(
        (tool) =>
          typeof tool.description !== "string" ||
          tool.description.trim() === "" ||
          JSON.stringify(Object.keys(tool).sort()) !== JSON.stringify(["description", "input_schema", "name", "strict"]),
      )
      .map((tool) => tool.name);
    expect({ custom_tools_seen: custom_tools.length > 0, offenders }).toEqual({ custom_tools_seen: true, offenders: [] });
  });

  test("Every one of Otis's custom tools is `strict: true`", async () => {
    const custom_tools = await custom_tools_of_the_main_turns();
    expect({
      custom_tools_seen: custom_tools.length > 0,
      not_strict: custom_tools.filter((tool) => tool.strict !== true).map((tool) => tool.name),
    }).toEqual({ custom_tools_seen: true, not_strict: [] });
  });

  test("Every one of Otis's custom tools is direct-only", async () => {
    const custom_tools = await custom_tools_of_the_main_turns();
    const callable_beyond_direct = custom_tools
      .filter((tool) => tool.allowed_callers !== undefined && JSON.stringify(tool.allowed_callers) !== JSON.stringify(["direct"]))
      .map((tool) => tool.name);
    expect({ custom_tools_seen: custom_tools.length > 0, callable_beyond_direct }).toEqual({
      custom_tools_seen: true,
      callable_beyond_direct: [],
    });
  });

  test("`strict: true` constrains tool inputs", async () => {
    const custom_tools = await custom_tools_of_the_main_turns();
    expect({
      custom_tools_seen: custom_tools.length > 0,
      strict_tools_with_an_open_input_schema: custom_tools
        .filter((tool) => tool.strict === true && open_object_schema_paths(tool.input_schema).length > 0)
        .map((tool) => tool.name),
    }).toEqual({ custom_tools_seen: true, strict_tools_with_an_open_input_schema: [] });
  });

  test("Structured outputs use `output_config.format` (JSON schema)", () => {
    const schema = { type: "object", additionalProperties: false, properties: { answer: { type: "string" } }, required: ["answer"] };
    expect(
      build_call_model_request({
        model: auxiliary_model,
        instruction: "Answer.",
        max_tokens: 100,
        output_format: { type: "json_schema", schema },
      }),
    ).toEqual({
      model: auxiliary_model,
      max_tokens: 100,
      messages: [user_message("Answer.")],
      output_config: { format: { type: "json_schema", schema } },
    });
  });

  test("Structured-output schemas require `additionalProperties: false`", async () => {
    const { options } = await run_ruse_flow_recording();
    const sort_call = vi.fn<typeof call_model>(async () => ({ status: "request_failed", detail: "Not needed." }));
    const conversation = stored_conversation_of(next_conversation_id());
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English", sort_call);
    const schemas = [...options, first_call_of(sort_call)[1]].map((step_options) => step_options.output_format?.schema);
    expect({
      schemas_seen: schemas.filter((schema) => schema !== undefined).length === schemas.length && schemas.length > 0,
      open_object_schemas: schemas.flatMap((schema) => open_object_schema_paths(schema)),
    }).toEqual({ schemas_seen: true, open_object_schemas: [] });
  });

  test("A document-citations fact-gathering call and a structured-output verification call are separate calls", async () => {
    const { options } = await run_ruse_flow_recording();
    const structured_requests = options
      .map((step_options) => build_call_model_request(step_options))
      .filter((request) => request.output_config?.format !== undefined);
    const document_blocks_in_structured_requests = structured_requests.flatMap((request) =>
      request.messages.flatMap((message) =>
        typeof message.content === "string" ? [] : message.content.filter((block) => block.type === "document"),
      ),
    );
    expect({
      structured_requests_seen: structured_requests.length > 0,
      document_blocks_in_structured_requests: document_blocks_in_structured_requests.length,
    }).toEqual({ structured_requests_seen: true, document_blocks_in_structured_requests: 0 });
  });

  test("Each `ruse_generator` audit step is one call", async () => {
    const { options, outcome } = await run_ruse_flow_recording();
    expect({ outcome: outcome.status, steps_that_carry_online_tools: options.map((step_options) => step_options.online === true) }).toEqual({
      outcome: "ok",
      steps_that_carry_online_tools: [true, false, true],
    });
  });
});

describe("Server-side online tools", () => {
  test("`web_search` and `web_fetch` are enabled per request", async () => {
    await converse({ conversation_id: next_conversation_id() });
    queue_answers(answer_message());
    await request_otis_reply(person_API_key, plain_request());
    const carries_both = (body: Wire_body): boolean =>
      ["web_search", "web_fetch"].every((tool_name) => tool_names_of(body).includes(tool_name));
    expect([carries_both(sent_message_body(0)), carries_both(sent_message_body(1))]).toEqual([true, false]);
  });

  test("`web_search` and `web_fetch` are executed on Anthropic's side", async () => {
    const dispatch = vi.fn<Tool_dispatch>(async () => ({ text: "Handled.", is_error: false }));
    const creator = scripted_creator([
      message_of({ content: [web_search_use_block, web_search_result_block(opaque_base64("results", 60)), text_block("Found it.")] }),
    ]);
    const outcome = await drive_tool_loop(creator.create_message, [], dispatch);
    expect({ dispatched: dispatch.mock.calls.length, status: outcome.status }).toEqual({ dispatched: 0, status: "reply_ready" });
  });

  test("The tool types of `web_search` and `web_fetch` are declared in `online_native_tools`, with dynamic filtering", () => {
    expect(online_native_tools).toEqual([
      { name: "web_search", type: expect.stringMatching(/^web_search_\d{8}$/) },
      { name: "web_fetch", type: expect.stringMatching(/^web_fetch_\d{8}$/) },
    ]);
  });

  test("`encrypted_content` of a `web_search_result` entry is round-tripped back to Anthropic verbatim on the next call", async () => {
    const encrypted_content = opaque_base64("encrypted_content", 300);
    const creator = scripted_creator([
      message_of({ stop_reason: "pause_turn", content: [web_search_use_block, web_search_result_block(encrypted_content)] }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], unexpected_dispatch);
    const echoed = content_blocks_of(creator.calls[1] ?? [])
      .filter((block) => block.type === "web_search_tool_result")
      .flatMap((block) => (block.content as { encrypted_content: string }[]).map((result) => result.encrypted_content));
    expect(echoed).toEqual([encrypted_content]);
  });

  test("`encrypted_content` is never rendered", async () => {
    const conversation_id = next_conversation_id();
    const encrypted_content = opaque_base64("never_rendered", 200);
    await converse({
      conversation_id,
      answers: [
        answer_message({
          content: [web_search_use_block, web_search_result_block(encrypted_content), text_block("The sourced reply.")],
        }),
      ],
    });
    const view = await open_conversation_page(conversation_id);
    await reveal_reply(view);
    expect({
      reply_is_shown: view.mount_point.textContent?.includes("The sourced reply."),
      encrypted_content_is_shown: view.mount_point.innerHTML.includes(encrypted_content),
    }).toEqual({ reply_is_shown: true, encrypted_content_is_shown: false });
  });

  test("Assembling the display text joins the `text` blocks while iterating over each block's own citations", async () => {
    const citation = {
      type: "web_search_result_location",
      url: "https://example.test/a",
      title: "A page",
      cited_text: "A cited passage.",
      encrypted_index: opaque_base64("index", 40),
    };
    const creator = scripted_creator([
      message_of({
        content: [
          { type: "text", text: "First sentence.", citations: [citation] },
          { type: "text", text: "Second sentence.", citations: null },
        ],
      }),
    ]);
    const { reply_text } = ready_reply(await drive_tool_loop(creator.create_message, [], unexpected_dispatch));
    expect({
      words: reply_text.split(/\s+/),
      annotated: /\[\d+\]|example\.test|A cited passage/.test(reply_text),
    }).toEqual({ words: ["First", "sentence.", "Second", "sentence."], annotated: false });
  });

  test("`encrypted_index` of a citation is opaque and round-trip-only, like `encrypted_content`", async () => {
    const encrypted_index = opaque_base64("index", 40);
    const cited_block = {
      type: "text",
      text: "A cited sentence.",
      citations: [
        {
          type: "web_search_result_location",
          url: "https://example.test/a",
          title: "A page",
          cited_text: "A cited passage.",
          encrypted_index,
        },
      ],
    };
    const creator = scripted_creator([
      message_of({ stop_reason: "pause_turn", content: [cited_block] }),
      message_of({ content: [cited_block] }),
    ]);
    const { reply_text } = ready_reply(await drive_tool_loop(creator.create_message, [], unexpected_dispatch));
    const echoed = content_blocks_of(creator.calls[1] ?? []).flatMap((block) =>
      ((block.citations ?? []) as { encrypted_index: string }[]).map((citation) => citation.encrypted_index),
    );
    expect({ echoed_verbatim: echoed, rendered_in_the_reply: reply_text.includes(encrypted_index) }).toEqual({
      echoed_verbatim: [encrypted_index],
      rendered_in_the_reply: false,
    });
  });

  test("On `stop_reason: \"pause_turn\"`, `drive_tool_loop` re-appends the assistant content and re-calls with no new user message", async () => {
    const paused_content = [web_search_use_block];
    const creator = scripted_creator([
      message_of({ stop_reason: "pause_turn", content: paused_content }),
      message_of({ content: [text_block("Resumed.")] }),
    ]);
    const prefix = [user_message("Search for something.")];
    await drive_tool_loop(creator.create_message, prefix, unexpected_dispatch);
    expect(creator.calls[1]).toEqual([...prefix, { role: "assistant", content: paused_content }]);
  });

  test("Replaying assistant content with a `web_search_tool_result` block round-trips cleanly", async () => {
    const conversation_id = next_conversation_id();
    const result_block = web_search_result_block(opaque_base64("replayed", 120));
    await converse({
      conversation_id,
      answers: [answer_message({ content: [web_search_use_block, result_block, text_block("The sourced reply.")] })],
    });
    await converse({ conversation_id });
    expect(content_blocks_of(sent_message_body(1).messages).filter((block) => block.type === "web_search_tool_result")).toEqual([
      result_block,
    ]);
  });

  test("The `pause_turn` handling is bounded by the same round cap as ordinary tool use", async () => {
    const creator = scripted_creator([message_of({ stop_reason: "pause_turn", content: [web_search_use_block] })], {
      repeat_last: true,
    });
    const outcome = await drive_tool_loop(creator.create_message, [], unexpected_dispatch);
    expect({ creator_calls: creator.calls.length, outcome }).toEqual({
      creator_calls: 10,
      outcome: { status: "tool_rounds_exhausted", round_limit: 10 },
    });
  });

  test("Native tools are carried in a dispatch-less `Tool_bundle`", async () => {
    await converse({ conversation_id: next_conversation_id() });
    const native_tool_names = [...online_native_tools, ...code_execution_native_tools].map((tool) => tool.name);
    const carried_by_a_bundle_with_a_dispatch = (composed_bundle_sets[0] ?? [])
      .filter((bundle) => bundle.dispatch !== undefined)
      .flatMap((bundle) => bundle.tools.map((tool) => tool.name))
      .filter((tool_name) => native_tool_names.includes(tool_name));
    expect(carried_by_a_bundle_with_a_dispatch).toEqual([]);
  });

  test("In a `Tool_bundle`, `dispatch` is optional", () => {
    expectTypeOf<Tool_bundle["dispatch"]>().toEqualTypeOf<Tool_dispatch | undefined>();
    expectTypeOf<{ tools: Tool_bundle["tools"] }>().toExtend<Tool_bundle>();
    expect(compose_tool_bundles([{ tools: online_native_tools }]).tools.map((tool) => tool.name)).toEqual([
      "web_search",
      "web_fetch",
    ]);
  });

  test("`compose_tool_bundles` merges the tools of a dispatch-less `Tool_bundle` into the request without registering a handler for them", async () => {
    const handler = vi.fn<Tool_dispatch>(async () => ({ text: "Handled.", is_error: false }));
    const composed = compose_tool_bundles([
      { tools: code_execution_native_tools },
      { tools: [custom_tool_of("a_custom_tool")], dispatch: handler },
    ]);
    const answer_for_the_native_tool = await composed.dispatch(tool_use_block("toolu_1", "code_execution"));
    await composed.dispatch(tool_use_block("toolu_2", "a_custom_tool"));
    expect({
      merged_tool_names: composed.tools.map((tool) => tool.name),
      native_tool_answered_as_error: answer_for_the_native_tool.is_error,
      handler_calls: handler.mock.calls.map(([tool_use]) => tool_use.name),
    }).toEqual({
      merged_tool_names: ["code_execution", "a_custom_tool"],
      native_tool_answered_as_error: true,
      handler_calls: ["a_custom_tool"],
    });
  });

  test("Native tools use the same channel the custom tool bundles use", async () => {
    await converse({ conversation_id: next_conversation_id() });
    const bundles = composed_bundle_sets[0] ?? [];
    const composed_names = bundles.flatMap((bundle) => bundle.tools.map((tool) => tool.name));
    expect({
      compositions: composed_bundle_sets.length,
      sent_tools_are_the_composed_tools: JSON.stringify(tool_names_of(sent_message_body())) === JSON.stringify(composed_names),
      composed_kinds: [composed_names.includes("notebook_page_titles"), composed_names.includes("web_search")],
    }).toEqual({ compositions: 1, sent_tools_are_the_composed_tools: true, composed_kinds: [true, true] });
  });

  test("A native tool never arrives as a `tool_use` block to route", async () => {
    const dispatch = vi.fn<Tool_dispatch>(async () => ({ text: "A tool result.", is_error: false }));
    const creator = scripted_creator([
      message_of({
        stop_reason: "tool_use",
        content: [web_search_use_block, web_search_result_block(opaque_base64("routed", 60)), tool_use_block("toolu_1", "a_custom_tool")],
      }),
      message_of(),
    ]);
    await drive_tool_loop(creator.create_message, [], dispatch);
    expect(dispatch.mock.calls.map(([tool_use]) => tool_use.name)).toEqual(["a_custom_tool"]);
  });

  test("The online tool versions in `online_native_tools` require the online tier", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(
      answer_message({ content: [text_block("Something quiet.")] }),
      answer_message({ content: [text_block(JSON.stringify({ title: "A title", summary: "A summary.", category: "A category" }))] }),
    );
    await build_thinking_visual_context().request_soundscape();
    const conversation = stored_conversation_of(next_conversation_id());
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English");
    expect(message_requests().map((request) => [(request.body as Wire_body).model, (request.body as Wire_body).tools])).toEqual([
      [auxiliary_model, undefined],
      [auxiliary_model, undefined],
    ]);
  });

  test("The online-tier requirement is enforced at compile time, not by a runtime check", () => {
    // @ts-expect-error an auxiliary model cannot carry online tools, and the compiler is the only gate
    const options: Call_model_options = { model: auxiliary_model, online: true, instruction: "Check this.", max_tokens: 100 };
    expect(
      (build_call_model_request(options).tools ?? []).flatMap((tool) => ("name" in tool ? [tool.name] : [])),
    ).toEqual(["web_search", "web_fetch"]);
  });

  test("The model catalog is typed as a union (`Online_model_id`, `Auxiliary_model_id`, `Model_id` = either)", () => {
    expectTypeOf<Model_id>().toEqualTypeOf<Online_model_id | Auxiliary_model_id>();
    expectTypeOf<Online_model_id>().not.toEqualTypeOf<Auxiliary_model_id>();
    expectTypeOf<Online_model_id & Auxiliary_model_id>().toBeNever();
  });

  test("In the main turn, every path that carries online tools takes an `Online_model_id`", () => {
    expectTypeOf<Run_otis_turn_options["model"]>().toEqualTypeOf<Online_model_id>();
    expectTypeOf(read_selected_otis_model).returns.toEqualTypeOf<Online_model_id>();
    expectTypeOf(selectable_otis_model_ids).toEqualTypeOf<readonly Online_model_id[]>();
  });

  test("In the `ruse_generator`'s audit steps through `call_model`, every path that carries online tools takes an `Online_model_id`", async () => {
    const { options } = await run_ruse_flow_recording();
    const models_of_the_online_steps = options.filter((step_options) => step_options.online === true).map((step_options) => step_options.model);
    expect({
      online_steps_seen: models_of_the_online_steps.length > 0,
      every_model_is_of_the_online_tier: models_of_the_online_steps.every((model_id) =>
        (selectable_otis_model_ids as readonly string[]).includes(model_id),
      ),
    }).toEqual({ online_steps_seen: true, every_model_is_of_the_online_tier: true });
  });

  test("An auxiliary-plus-online request does not type-check", () => {
    // @ts-expect-error online tools are only assignable together with an Online_model_id
    const call_model_options: Call_model_options = { model: auxiliary_model, online: true, instruction: "Check this.", max_tokens: 100 };
    // @ts-expect-error online tools are only assignable together with an Online_model_id
    const side_call_options: Side_call_options = { model: auxiliary_model, online: true, instruction: "Check this.", max_tokens: 100 };
    expect([call_model_options.model, side_call_options.model]).toEqual([auxiliary_model, auxiliary_model]);
  });

  test("The online tools are carried with a governing realm", () => {
    const { online_realm } = split_online_realm(realm_registry);
    const online_realm_name = online_realm?.name ?? "";
    const read_realm_tool = realm_tool_bundle.tools.find((tool) => tool.name === read_realm_tool_name);
    const schema = (read_realm_tool as Tool | undefined)?.input_schema as { properties?: { realm_name?: { enum?: string[] } } } | undefined;
    expect({
      online_tools_in_the_bundle: online_native_tools.every((tool) => realm_tool_bundle.tools.some((carried) => carried.name === tool.name)),
      realm_registered: online_realm_name !== "",
      realm_offered_by_the_realm_tool: schema?.properties?.realm_name?.enum?.includes(online_realm_name) ?? false,
      realm_has_a_body: (find_realm_body(online_realm_name) ?? "").length > 0,
    }).toEqual({
      online_tools_in_the_bundle: true,
      realm_registered: true,
      realm_offered_by_the_realm_tool: true,
      realm_has_a_body: true,
    });
  });

  test("The ground-rules prose and the tool specs are composed as one unit", () => {
    const online_realm: Realm_entry = { name: "online", description: "A test realm.", body: "A test body." };
    const prose_realm: Realm_entry = { name: "a_prose_realm", description: "Another test realm.", body: "Another test body." };
    const bundle = build_online_coupled_bundle([prose_realm], online_realm);
    const realm_tool = bundle.tools.find((tool) => tool.name === read_realm_tool_name) as Tool | undefined;
    const schema = realm_tool?.input_schema as { properties?: { realm_name?: { enum?: string[] } } } | undefined;
    expect({
      one_bundle_holds_both: online_native_tools.every((tool) => bundle.tools.some((carried) => carried.name === tool.name)),
      realm_names_offered_with_the_tools: schema?.properties?.realm_name?.enum,
    }).toEqual({ one_bundle_holds_both: true, realm_names_offered_with_the_tools: ["a_prose_realm", "online"] });
  });

  test("A request never holds the online tools without the rules that discipline them", () => {
    const without_the_realm = build_online_coupled_bundle([], undefined);
    const with_the_realm = build_online_coupled_bundle([], { name: "online", description: "A test realm.", body: "A test body." });
    const carries_online_tools = (bundle: Tool_bundle): boolean => bundle.tools.some((tool) => tool.name === "web_search");
    expect([carries_online_tools(without_the_realm), carries_online_tools(with_the_realm)]).toEqual([false, true]);
  });
});

describe("Server-side code execution", () => {
  test("`code_execution` runs code in a sandbox on Anthropic's side, so Otis computes numbers exactly", async () => {
    const dispatch = vi.fn<Tool_dispatch>(async () => ({ text: "Handled.", is_error: false }));
    const creator = scripted_creator([
      message_of({
        content: [
          { type: "server_tool_use", id: "srvtoolu_2", name: "code_execution", input: { code: "print(2 + 2)" } },
          { type: "code_execution_tool_result", tool_use_id: "srvtoolu_2", content: { type: "code_execution_result", stdout: "4\n", stderr: "", return_code: 0, content: [] } },
          text_block("The sum is 4."),
        ],
      }),
    ]);
    const outcome = await drive_tool_loop(creator.create_message, [], dispatch);
    expect({ dispatched: dispatch.mock.calls.length, status: outcome.status }).toEqual({ dispatched: 0, status: "reply_ready" });
  });

  test("The tool type of `code_execution` is declared in `code_execution_native_tools`", () => {
    expect(code_execution_native_tools).toEqual([
      { name: "code_execution", type: expect.stringMatching(/^code_execution_\d{8}$/) },
    ]);
  });

  test("The app sends only the name and the type of `code_execution`", async () => {
    await converse({ conversation_id: next_conversation_id() });
    expect((sent_message_body().tools ?? []).filter((tool) => tool.name === "code_execution")).toEqual(
      JSON.parse(JSON.stringify(code_execution_native_tools)),
    );
  });

  test("The description Otis reads for `code_execution` is Anthropic's own", async () => {
    await converse({ conversation_id: next_conversation_id() });
    const sent = (sent_message_body().tools ?? []).filter((tool) => tool.name === "code_execution");
    expect(sent.map((tool) => [tool.description, tool.input_schema])).toEqual([[undefined, undefined]]);
  });

  test("`code_execution` is carried in a dispatch-less bundle", async () => {
    await converse({ conversation_id: next_conversation_id() });
    const carrier = (composed_bundle_sets[0] ?? []).find((bundle) => bundle.tools.some((tool) => tool.name === "code_execution"));
    expect({ carrier_found: carrier !== undefined, carrier_has_a_dispatch: carrier?.dispatch !== undefined }).toEqual({
      carrier_found: true,
      carrier_has_a_dispatch: false,
    });
  });

  test("The conversation turn alone carries `code_execution`", async () => {
    write_stored_api_key(person_API_key);
    await converse({ conversation_id: next_conversation_id() });
    await send_meet_otis_message();
    const { options } = await run_ruse_flow_recording();
    const sort_call = vi.fn<typeof call_model>(async () => ({ status: "request_failed", detail: "Not needed." }));
    const conversation = stored_conversation_of(next_conversation_id());
    await request_sort_proposal(person_API_key, conversation, [conversation], [], "English", sort_call);
    const carries_code_execution = (request: Message_create_params): boolean =>
      (request.tools ?? []).some((tool) => "name" in tool && tool.name === "code_execution");
    expect({
      conversation_turn: tool_names_of(sent_message_body(0)).includes("code_execution"),
      meet_otis: tool_names_of(sent_message_body(1)).includes("code_execution"),
      ruse_generator_steps: options.some((step_options) => carries_code_execution(build_call_model_request(step_options))),
      sort_proposal: carries_code_execution(build_call_model_request(first_call_of(sort_call)[1])),
    }).toEqual({ conversation_turn: true, meet_otis: false, ruse_generator_steps: false, sort_proposal: false });
  });
});

const PDF_bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 1, 2, 3, 250, 251, 252]);
const PDF_base64 = btoa(String.fromCharCode(...PDF_bytes));

function prompt_document_of(title: string, base64_data = PDF_base64): Prompt_document {
  return { title, base64_data };
}

function document_block_of(title: string, data = PDF_base64): Record<string, unknown> {
  return { type: "document", source: { type: "base64", media_type: "application/pdf", data }, title };
}

function document_blocks_of(messages: Message_param[]): Record<string, unknown>[] {
  return content_blocks_of(messages).filter((block) => block.type === "document");
}

async function wait_for_the_turn_to_be_logged(): Promise<string> {
  await wait_until(async () => {
    expect(await read_browser_log_as_markdown()).toContain("turn_outcome");
  });
  return read_browser_log_as_markdown();
}

describe("Documents intake", () => {
  test("A PDF attached in the prompt box is carried in the turn's user message as the Messages API's `document` block", async () => {
    write_stored_api_key(person_API_key);
    const intent = find_intent_by_id("discuss");
    if (!intent) throw new Error("no intent named discuss");
    const session = begin_new_conversation_session(intent);
    const prompt_box = create_prompt_box({ get_session: () => session, on_turn_started: vi.fn() });
    mount_point_for_test().append(prompt_box.container);
    const attach_input = query_required<HTMLInputElement>(prompt_box.container, "input[type=file]");
    Object.defineProperty(attach_input, "files", {
      value: [new File([PDF_bytes], "paper.pdf", { type: "application/pdf" })],
      configurable: true,
    });
    attach_input.dispatchEvent(new Event("change", { bubbles: true }));
    enter_text(query_required<HTMLTextAreaElement>(prompt_box.container, "textarea"), "Please read this.");
    queue_answers(answer_message());
    query_required<HTMLButtonElement>(prompt_box.container, "button[data-send-shortcut]").click();
    await wait_until(() => {
      expect(message_requests()).toHaveLength(1);
    });
    await registered_conversation_turn(session.get_conversation_id())?.result;
    const messages = sent_message_body().messages;
    expect(document_blocks_of(messages.slice(-1))).toEqual([document_block_of("paper.pdf")]);
  });

  test("The `document` block has a base64 source", () => {
    const message = compose_new_user_message("Read this.", [prompt_document_of("paper.pdf")]);
    expect(document_blocks_of([message]).map((block) => block.source)).toEqual([
      { type: "base64", media_type: "application/pdf", data: PDF_base64 },
    ]);
  });

  test("The `document` block has the file's name as its `title`", () => {
    const message = compose_new_user_message("Read these.", [prompt_document_of("first.pdf"), prompt_document_of("second.pdf")]);
    expect(document_blocks_of([message]).map((block) => block.title)).toEqual(["first.pdf", "second.pdf"]);
  });

  test("The `document` block comes ahead of the text block", () => {
    const message = compose_new_user_message("Read these.", [prompt_document_of("first.pdf"), prompt_document_of("second.pdf")]);
    expect(content_blocks_of([message]).map((block) => block.type)).toEqual(["document", "document", "text"]);
  });

  test("A prompt without documents stays one string", () => {
    expect(compose_new_user_message("Just words.")).toEqual({ role: "user", content: "Just words." });
  });

  test("The `document` block is stored in the turn's transcript", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("paper.pdf")] });
    const [turn] = await stored_turns_of(conversation_id);
    expect(document_blocks_of(turn?.messages ?? [])).toEqual([document_block_of("paper.pdf")]);
  });

  test("The `document` block is replayed with the turn's transcript", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("paper.pdf")] });
    await converse({ conversation_id });
    expect(document_blocks_of(sent_message_body(1).messages)).toEqual([document_block_of("paper.pdf")]);
  });

  test("The file stays in the browser", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("paper.pdf")] });
    await converse({ conversation_id });
    expect({
      endpoints_reached: [...new Set(sdk_transport.requests.map((request) => new URL(request.url).pathname))],
      source_types_sent: document_blocks_of(sent_message_body(1).messages).map((block) => (block.source as { type: string }).type),
    }).toEqual({ endpoints_reached: ["/v1/messages"], source_types_sent: ["base64"] });
  });

  test("The file reaches the model byte-identical on every later turn", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("paper.pdf")] });
    await converse({ conversation_id });
    await converse({ conversation_id });
    const replayed_data = [1, 2].flatMap((request_index) =>
      document_blocks_of(sent_message_body(request_index).messages).map((block) => (block.source as { data: string }).data),
    );
    expect(replayed_data).toEqual([PDF_base64, PDF_base64]);
  });

  test("The file goes into the Backup with its conversation", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("paper.pdf")] });
    const archive = await build_backup_archive(
      { local_storage: read_backed_up_local_storage(), object_stores: await read_all_object_stores() },
      new Date(),
    );
    const archived_conversations = (parse_backup_archive(archive).state.object_stores.conversations ?? []) as Stored_conversation[];
    expect(
      archived_conversations
        .filter((conversation) => conversation.conversation_id === conversation_id)
        .flatMap((conversation) => document_blocks_of(conversation.turns.flatMap((turn) => turn.messages))),
    ).toEqual([document_block_of("paper.pdf")]);
  });

  test("The page shows a turn's document names from the transcript (`document_titles_of_transcript`)", async () => {
    const conversation_id = next_conversation_id();
    await converse({
      conversation_id,
      user_prompt: "Read these.",
      documents: [prompt_document_of("first.pdf"), prompt_document_of("second.pdf")],
    });
    const [stored_turn] = await stored_turns_of(conversation_id);
    const view = await open_conversation_page(conversation_id);
    await reveal_reply(view);
    expect({
      names_on_the_page: Array.from(view.mount_point.querySelectorAll(".turn-prompt-documents li"), (item) => item.textContent),
      names_in_the_transcript: document_titles_of_transcript(stored_turn?.messages ?? []),
    }).toEqual({ names_on_the_page: ["first.pdf", "second.pdf"], names_in_the_transcript: ["first.pdf", "second.pdf"] });
  });

  test("The API's limits of 32 MB and 600 pages apply per request, and so to all documents of a conversation together", async () => {
    const conversation_id = next_conversation_id();
    await converse({ conversation_id, documents: [prompt_document_of("first.pdf")] });
    await converse({ conversation_id, documents: [prompt_document_of("second.pdf")] });
    await converse({ conversation_id });
    expect(document_blocks_of(sent_message_body(2).messages).map((block) => block.title)).toEqual(["first.pdf", "second.pdf"]);
  });

  test("The diagnostics log records the number of documents at turn start", async () => {
    vi.stubEnv("MODE", "production");
    await converse({
      conversation_id: next_conversation_id(),
      documents: [prompt_document_of("first.pdf"), prompt_document_of("second.pdf")],
    });
    const log = await wait_for_the_turn_to_be_logged();
    const turn_start_entry = log.split("\n## ").find((entry) => entry.includes("turn_start")) ?? "";
    expect(turn_start_entry).toMatch(/documents\D{0,3}2\b|\b2 documents?\b/);
  });

  test("The diagnostics log never records a block's data", async () => {
    vi.stubEnv("MODE", "production");
    await converse({ conversation_id: next_conversation_id(), documents: [prompt_document_of("paper.pdf")] });
    const log = await wait_for_the_turn_to_be_logged();
    expect({ log_holds_the_turn: log.includes("turn_start"), log_holds_the_base64_data: log.includes(PDF_base64) }).toEqual({
      log_holds_the_turn: true,
      log_holds_the_base64_data: false,
    });
  });
});

const input_samples: Record<API_key_check, string> = {
  empty: "   ",
  leading_part_of_prefix: "sk-a",
  OpenAI_API_key: `sk-proj-${"a".repeat(40)}`,
  not_Anthropic_API_key: "this-is-not-an-anthropic-key",
  wrong_length: `${anthropic_API_key_prefix}too-short`,
  well_formed: well_formed_API_key("sample"),
};

const danger_border_rule = /\.api-key-input\.shows-check-message\s*\{[^}]*border-color:\s*var\(--color-danger\)/;

function removal_events(): string[] {
  return call_trace.events.filter(
    (event) => event === "log_model_error" || event === "remove_confirmed_invalid_API_key",
  );
}

async function check_message_state_of(check: API_key_check): Promise<{
  message: string | null;
  follows_the_field: boolean;
  field_marked: boolean;
  stylesheet_gives_the_danger_border: boolean;
}> {
  const view = await render_technical_config();
  enter_text(view.field, input_samples[check]);
  return {
    message: view.outcome_line.textContent,
    follows_the_field: (view.field.compareDocumentPosition(view.outcome_line) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    field_marked: view.field.classList.contains("shows-check-message"),
    stylesheet_gives_the_danger_border: danger_border_rule.test(technical_config_stylesheet),
  };
}

describe("API key and cost", () => {
  test("The API key lives in localStorage, `otis_dio_anthropic_api_key`", () => {
    write_stored_api_key(person_API_key);
    expect({
      key: anthropic_api_key_storage_key,
      stored: localStorage.getItem("otis_dio_anthropic_api_key"),
    }).toEqual({ key: "otis_dio_anthropic_api_key", stored: person_API_key });
  });

  test("The API key is per-install", () => {
    write_stored_api_key(person_API_key);
    write_language("deutsch");
    const backed_up_keys = Object.keys(read_backed_up_local_storage());
    expect({
      backup_holds_the_API_key: backed_up_keys.includes(anthropic_api_key_storage_key),
      backup_holds_a_preference: backed_up_keys.includes(language_storage_key),
    }).toEqual({ backup_holds_the_API_key: false, backup_holds_a_preference: true });
  });

  test("The technical config page collects the API key in a plain text field", async () => {
    const view = await render_technical_config();
    enter_text(view.field, person_API_key);
    expect({ tag: view.field.tagName, shows_the_content: view.field.value }).toEqual({
      tag: "TEXTAREA",
      shows_the_content: person_API_key,
    });
  });

  test("The field has spellcheck off", async () => {
    const view = await render_technical_config();
    // jsdom does not reflect the spellcheck property to its attribute, so either form counts as off.
    expect(view.field.spellcheck === false || view.field.getAttribute("spellcheck") === "false").toBe(true);
  });

  test("The technical config page offers a test-connection check", async () => {
    const view = await render_technical_config();
    expect(view.test_button.textContent).toBe(current_UI_strings().technical_config.test);
  });

  test("The field is a `textarea` of 3 rows of 38 characters", async () => {
    const view = await render_technical_config();
    expect({ tag: view.field.tagName, rows: view.field.rows, cols: view.field.cols }).toEqual({
      tag: "TEXTAREA",
      rows: 3,
      cols: 38,
    });
  });

  test("The field is set in the code font", async () => {
    const view = await render_technical_config();
    write_code_font("fira_code");
    apply_font();
    expect({
      field_has_the_stylesheet_class: view.field.classList.contains("api-key-input"),
      stylesheet_uses_the_code_font_custom_property: /\.api-key-input\s*\{[^}]*font-family:\s*var\(--font-mono\)/.test(technical_config_stylesheet),
      code_font_custom_property_follows_the_preference: document.documentElement.style.getPropertyValue("--font-mono").includes("Fira Code"),
    }).toEqual({
      field_has_the_stylesheet_class: true,
      stylesheet_uses_the_code_font_custom_property: true,
      code_font_custom_property_follows_the_preference: true,
    });
  });

  test("A whole API key shows at once in the field", async () => {
    const view = await render_technical_config();
    expect(view.field.rows * view.field.cols).toBeGreaterThanOrEqual(anthropic_API_key_length);
  });

  test("The field wraps at any character", async () => {
    const view = await render_technical_config();
    expect({
      wrap: view.field.getAttribute("wrap"),
      stylesheet_breaks_at_any_character: /\.api-key-input\s*\{[^}]*word-break:\s*break-all/.test(technical_config_stylesheet),
    }).toEqual({ wrap: "soft", stylesheet_breaks_at_any_character: true });
  });

  test("The field never holds a line break", async () => {
    const view = await render_technical_config();
    const enter_press = press_key(view.field, { key: "Enter" });
    enter_text(view.field, "sk-ant-ab\ncd");
    expect({
      enter_default_prevented: enter_press.defaultPrevented,
      value_has_a_line_break: /[\r\n]/.test(view.field.value),
    }).toEqual({ enter_default_prevented: true, value_has_a_line_break: false });
  });

  test("Enter in the field runs the connection test", async () => {
    const view = await render_technical_config();
    queue_answers(answer_models(otis_model, auxiliary_model));
    enter_text(view.field, person_API_key);
    press_key(view.field, { key: "Enter" });
    await wait_until(() => {
      expect(view.navigate).toHaveBeenCalledTimes(2);
    });
    expect(sdk_transport.requests.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual([
      "GET /v1/models",
    ]);
  });

  test("`Ctrl+Enter` in the field runs the connection test", async () => {
    const view = await render_technical_config();
    queue_answers(answer_models(otis_model, auxiliary_model));
    enter_text(view.field, person_API_key);
    press_key(view.field, { key: "Enter", ctrlKey: true });
    await wait_until(() => {
      expect(view.navigate).toHaveBeenCalledTimes(2);
    });
    expect(sdk_transport.requests.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual([
      "GET /v1/models",
    ]);
  });

  test("The `textarea` is marked `data-single-line`", async () => {
    const view = await render_technical_config();
    expect({ tag: view.field.tagName, marked: view.field.hasAttribute("data-single-line") }).toEqual({
      tag: "TEXTAREA",
      marked: true,
    });
  });

  test("Line breaks in pasted text are removed", async () => {
    const view = await render_technical_config();
    enter_text(view.field, "sk-ant-ab\ncd\r\nef");
    expect(view.field.value).toBe("sk-ant-abcdef");
  });

  test("On every change, `check_API_key_input` sorts the trimmed content", () => {
    expect({
      ...Object.fromEntries(Object.entries(input_samples).map(([check, input]) => [check, check_API_key_input(input)])),
      padded_well_formed: check_API_key_input(`\n  ${input_samples.well_formed}\t `),
    }).toEqual({
      empty: "empty",
      leading_part_of_prefix: "leading_part_of_prefix",
      OpenAI_API_key: "OpenAI_API_key",
      not_Anthropic_API_key: "not_Anthropic_API_key",
      wrong_length: "wrong_length",
      well_formed: "well_formed",
      padded_well_formed: "well_formed",
    });
  });

  test("`OpenAI_API_key` shows a check message under the field", async () => {
    const state = await check_message_state_of("OpenAI_API_key");
    expect({ message: state.message, follows_the_field: state.follows_the_field }).toEqual({
      message: current_UI_strings().technical_config.check_message_OpenAI_API_key,
      follows_the_field: true,
    });
  });

  test("`not_Anthropic_API_key` shows a check message under the field", async () => {
    const state = await check_message_state_of("not_Anthropic_API_key");
    expect({ message: state.message, follows_the_field: state.follows_the_field }).toEqual({
      message: current_UI_strings().technical_config.check_message_not_Anthropic_API_key,
      follows_the_field: true,
    });
  });

  test("`wrong_length` shows a check message under the field", async () => {
    const state = await check_message_state_of("wrong_length");
    expect({ message: state.message, follows_the_field: state.follows_the_field }).toEqual({
      message: current_UI_strings().technical_config.check_message_wrong_length(anthropic_API_key_length),
      follows_the_field: true,
    });
  });

  test("`OpenAI_API_key` gives the field the `--color-danger` border", async () => {
    const state = await check_message_state_of("OpenAI_API_key");
    expect({ field_marked: state.field_marked, stylesheet_gives_the_danger_border: state.stylesheet_gives_the_danger_border }).toEqual({
      field_marked: true,
      stylesheet_gives_the_danger_border: true,
    });
  });

  test("`not_Anthropic_API_key` gives the field the `--color-danger` border", async () => {
    const state = await check_message_state_of("not_Anthropic_API_key");
    expect({ field_marked: state.field_marked, stylesheet_gives_the_danger_border: state.stylesheet_gives_the_danger_border }).toEqual({
      field_marked: true,
      stylesheet_gives_the_danger_border: true,
    });
  });

  test("`wrong_length` gives the field the `--color-danger` border", async () => {
    const state = await check_message_state_of("wrong_length");
    expect({ field_marked: state.field_marked, stylesheet_gives_the_danger_border: state.stylesheet_gives_the_danger_border }).toEqual({
      field_marked: true,
      stylesheet_gives_the_danger_border: true,
    });
  });

  test("The length message names the expected length", async () => {
    const state = await check_message_state_of("wrong_length");
    expect(state.message).toContain(String(anthropic_API_key_length));
  });

  test("The connection test is enabled only for `well_formed`", async () => {
    const view = await render_technical_config();
    const disabled_by_check: Record<string, boolean> = {};
    for (const check of Object.keys(input_samples) as API_key_check[]) {
      enter_text(view.field, input_samples[check]);
      disabled_by_check[check] = view.test_button.disabled;
    }
    expect(disabled_by_check).toEqual({
      empty: true,
      leading_part_of_prefix: true,
      OpenAI_API_key: true,
      not_Anthropic_API_key: true,
      wrong_length: true,
      well_formed: false,
    });
  });

  test("The checks name only what copying the key again can fix", async () => {
    const view = await render_technical_config();
    const checks_with_a_message: string[] = [];
    for (const check of Object.keys(input_samples) as API_key_check[]) {
      enter_text(view.field, input_samples[check]);
      if (view.field.classList.contains("shows-check-message")) checks_with_a_message.push(check);
    }
    expect(checks_with_a_message).toEqual(["OpenAI_API_key", "not_Anthropic_API_key", "wrong_length"]);
  });

  test("Everything else, the version tag and the characters included, is Anthropic's answer to the connection test", async () => {
    const view = await render_technical_config();
    const odd_key = anthropic_API_key_prefix + "!#$%^&*()".padEnd(anthropic_API_key_length - anthropic_API_key_prefix.length, "?");
    queue_answers(answer_error(401, "authentication_error"));
    enter_text(view.field, odd_key);
    const test_enabled_for_the_odd_key = !view.test_button.disabled;
    view.test_button.click();
    await wait_until(() => {
      expect(view.outcome_line.textContent).toBe(current_UI_strings().technical_config.invalid_key);
    });
    expect({ test_enabled_for_the_odd_key, requests_sent: sdk_transport.requests.length }).toEqual({
      test_enabled_for_the_odd_key: true,
      requests_sent: 1,
    });
  });

  test("The connection test resolves into a `Connection_test_outcome`", async () => {
    const answers: Scripted_answer[] = [answer_models(otis_model, auxiliary_model), answer_models(), answer_error(401), answer_error(500)];
    const statuses: string[] = [];
    for (const answer of answers) {
      queue_answers(answer);
      statuses.push((await verify_api_key_connection(person_API_key)).status);
    }
    expect(statuses).toEqual(["connection_ok", "models_missing", "invalid_api_key", "request_failed"]);
  });

  test("The connection test resolves into `invalid_api_key` on HTTP 401", async () => {
    queue_answers(answer_error(401), answer_error(403));
    expect([
      (await verify_api_key_connection(person_API_key)).status,
      (await verify_api_key_connection(person_API_key)).status,
    ]).toEqual(["invalid_api_key", "request_failed"]);
  });

  test("A confirmed-invalid API key is removed", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_error(401));
    await request_otis_reply(person_API_key, plain_request());
    expect(read_stored_api_key()).toBeNull();
  });

  test("`request_otis_reply` calls `remove_confirmed_invalid_API_key` after logging the error", async () => {
    queue_answers(answer_error(401));
    await request_otis_reply(person_API_key, plain_request());
    expect(removal_events()).toEqual(["log_model_error", "remove_confirmed_invalid_API_key"]);
  });

  test("The message creator inside `run_otis_tool_turn` calls `remove_confirmed_invalid_API_key` after logging the error", async () => {
    queue_answers(answer_error(401));
    await run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch);
    expect(removal_events()).toEqual(["log_model_error", "remove_confirmed_invalid_API_key"]);
  });

  test("`call_model` calls `remove_confirmed_invalid_API_key` after logging the error", async () => {
    queue_answers(answer_error(401));
    await call_model(person_API_key, single_call_options());
    expect(removal_events()).toEqual(["log_model_error", "remove_confirmed_invalid_API_key"]);
  });

  test("On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` removes the entry with `clear_stored_api_key`", () => {
    write_stored_api_key(person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    const after_the_failure_of_the_stored_key = read_stored_api_key();
    write_stored_api_key(other_person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    const after_the_failure_of_an_older_key = read_stored_api_key();
    expect([after_the_failure_of_the_stored_key, after_the_failure_of_an_older_key]).toEqual([null, other_person_API_key]);
  });

  test("On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` shows the native alert `technical_config.API_key_removed_alert` in the interface language", () => {
    write_language("deutsch");
    write_stored_api_key(person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    const alerts_after_the_stored_key_failed = alert_spy.mock.calls.map((call) => call[0]);
    write_stored_api_key(other_person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    const german = UI_strings_for_locale("deutsch").technical_config.API_key_removed_alert;
    expect({
      alerts_after_the_stored_key_failed,
      alert_count_after_an_older_key_failed: alert_spy.mock.calls.length,
      differs_from_english: german !== UI_strings_for_locale("english").technical_config.API_key_removed_alert,
    }).toEqual({ alerts_after_the_stored_key_failed: [german], alert_count_after_an_older_key_failed: 1, differs_from_english: true });
  });

  test("Concurrent failures of one API key remove it once", async () => {
    write_stored_api_key(person_API_key);
    const remove_item_spy = vi.spyOn(Storage.prototype, "removeItem");
    queue_answers(answer_error(401), answer_error(401));
    await Promise.all([
      request_otis_reply(person_API_key, plain_request()),
      request_otis_reply(person_API_key, plain_request()),
    ]);
    expect(remove_item_spy.mock.calls.filter(([key]) => key === anthropic_api_key_storage_key)).toHaveLength(1);
  });

  test("Concurrent failures of one API key alert once", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_error(401), answer_error(401));
    await Promise.all([
      request_otis_reply(person_API_key, plain_request()),
      request_otis_reply(person_API_key, plain_request()),
    ]);
    expect(alert_spy).toHaveBeenCalledTimes(1);
  });

  test("The same removal that clears the stored entry also sets the API key removal flag, `otis_dio_API_key_removal_flag`", () => {
    write_stored_api_key(person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    expect({
      entry: read_stored_api_key(),
      flag_entry: localStorage.getItem("otis_dio_API_key_removal_flag"),
      flag: read_API_key_removal_flag(),
    }).toEqual({ entry: null, flag_entry: "true", flag: true });
  });

  test("While the API key removal flag is set and the field is empty, the technical config page shows the removal notice", async () => {
    set_API_key_removal_flag();
    const view = await render_technical_config();
    expect(view.outcome_line.textContent).toBe(current_UI_strings().technical_config.API_key_removal_notice);
  });

  test("A check message replaces the removal notice while one applies", async () => {
    set_API_key_removal_flag();
    const view = await render_technical_config();
    enter_text(view.field, input_samples.not_Anthropic_API_key);
    expect(view.outcome_line.textContent).toBe(current_UI_strings().technical_config.check_message_not_Anthropic_API_key);
  });

  test("The connection test's outcome replaces the removal notice while one applies", async () => {
    set_API_key_removal_flag();
    const view = await render_technical_config();
    queue_answers(answer_error(401, "authentication_error"));
    enter_text(view.field, person_API_key);
    view.test_button.click();
    await wait_until(() => {
      expect(view.outcome_line.textContent).toBe(current_UI_strings().technical_config.invalid_key);
    });
  });

  test("Storing an API key removes the API key removal flag", () => {
    set_API_key_removal_flag();
    write_stored_api_key(person_API_key);
    expect(read_API_key_removal_flag()).toBe(false);
  });

  test("Every other failure, HTTP 403 included, removes nothing: the stored API key stays in place", () => {
    const caught_errors: unknown[] = [
      api_error_of(403),
      api_error_of(400),
      api_error_of(404),
      api_error_of(429),
      api_error_of(500),
      new Anthropic.APIConnectionError({ message: "Connection error." }),
      new TypeError("Failed to fetch"),
    ];
    const kept_entries: (string | null)[] = [];
    for (const caught_error of caught_errors) {
      write_stored_api_key(person_API_key);
      remove_confirmed_invalid_API_key(person_API_key, caught_error);
      kept_entries.push(read_stored_api_key());
    }
    expect({ kept_entries, alerts: alert_spy.mock.calls.length, flag: read_API_key_removal_flag() }).toEqual({
      kept_entries: caught_errors.map(() => person_API_key),
      alerts: 0,
      flag: false,
    });
  });

  test("A catch site returns the same outcome with or without the removal of the stored API key", async () => {
    const catch_sites: (() => Promise<unknown>)[] = [
      () => request_otis_reply(person_API_key, plain_request()),
      () => run_otis_tool_turn(person_API_key, plain_request(), unexpected_dispatch),
      () => call_model(person_API_key, single_call_options()),
    ];
    async function outcomes_with_the_stored_key(stored_key: string): Promise<unknown[]> {
      const outcomes: unknown[] = [];
      for (const catch_site of catch_sites) {
        write_stored_api_key(stored_key);
        queue_answers(answer_error(401));
        outcomes.push(await catch_site());
      }
      return outcomes;
    }
    const with_the_removal = await outcomes_with_the_stored_key(person_API_key);
    const entry_after_the_first_run = read_stored_api_key();
    const without_the_removal = await outcomes_with_the_stored_key(other_person_API_key);
    expect({ removed_in_the_first_run: entry_after_the_first_run === null, outcomes: without_the_removal }).toEqual({
      removed_in_the_first_run: true,
      outcomes: with_the_removal,
    });
  });

  test("The connection test checks the field's content, not the stored API key", async () => {
    write_stored_api_key(person_API_key);
    const view = await render_technical_config();
    queue_answers(answer_models(otis_model, auxiliary_model));
    enter_text(view.field, other_person_API_key);
    view.test_button.click();
    await wait_until(() => {
      expect(view.navigate).toHaveBeenCalled();
    });
    expect(sent_request().headers.get("x-api-key")).toBe(other_person_API_key);
  });

  test("The connection test never reaches the removal of the stored API key", async () => {
    write_stored_api_key(person_API_key);
    queue_answers(answer_error(401));
    const outcome = await verify_api_key_connection(person_API_key);
    expect({
      outcome: outcome.status,
      stored_entry: read_stored_api_key(),
      alerts: alert_spy.mock.calls.length,
      removals_attempted: call_trace.events.filter((event) => event === "remove_confirmed_invalid_API_key"),
    }).toEqual({ outcome: "invalid_api_key", stored_entry: person_API_key, alerts: 0, removals_attempted: [] });
  });

  test("The page that made the request navigates to the technical config page once its own handling of the request has finished", async () => {
    write_stored_api_key(person_API_key);
    let meet_otis_status_line: HTMLElement | undefined;
    const meet_otis_status_at_navigation: string[] = [];
    const meet_otis_navigate = vi.fn<Navigate>(() => {
      meet_otis_status_at_navigation.push(meet_otis_status_line?.textContent ?? "");
    });
    const meet_otis_view = await open_meet_otis(meet_otis_navigate);
    meet_otis_status_line = meet_otis_view.status_line;
    queue_answers(answer_error(401));
    enter_text(meet_otis_view.prompt_input, "Hello there.");
    meet_otis_view.send_button.click();
    await wait_until(() => {
      expect(meet_otis_navigate).toHaveBeenCalledTimes(1);
    });

    write_stored_api_key(person_API_key);
    const conversation_id = next_conversation_id();
    await store_conversation(conversation_id);
    let conversation_mount_point: HTMLElement | undefined;
    const conversation_failure_at_navigation: string[] = [];
    const conversation_navigate = vi.fn<Navigate>(() => {
      conversation_failure_at_navigation.push(conversation_mount_point?.querySelector(".waiting-area > p")?.textContent ?? "");
    });
    const conversation_view = await open_conversation_page(conversation_id, conversation_navigate);
    conversation_mount_point = conversation_view.mount_point;
    queue_answers(answer_error(401));
    enter_text(query_required<HTMLTextAreaElement>(conversation_view.mount_point, ".prompt-box textarea"), "A question.");
    query_required<HTMLButtonElement>(conversation_view.mount_point, ".prompt-box button[data-send-shortcut]").click();
    await wait_until(() => {
      expect(conversation_navigate).toHaveBeenCalledTimes(1);
    });

    expect({
      meet_otis: {
        navigations: meet_otis_navigate.mock.calls.map((call) => call[0]),
        failure_notice_shown_at_navigation: (meet_otis_status_at_navigation[0] ?? "").startsWith(current_UI_strings().conversation.thinking_interrupted),
      },
      conversation: {
        navigations: conversation_navigate.mock.calls.map((call) => call[0]),
        failure_line_shown_at_navigation: conversation_failure_at_navigation[0] === current_UI_strings().conversation.turn_failed,
      },
    }).toEqual({
      meet_otis: { navigations: [{ name: "technical_config" }], failure_notice_shown_at_navigation: true },
      conversation: { navigations: [{ name: "technical_config" }], failure_line_shown_at_navigation: true },
    });
  });
});

describe("Context window", () => {
  test("The whole conversation is replayed on every request, as one context", async () => {
    const conversation_id = next_conversation_id();
    for (const prompt of ["The first prompt.", "The second prompt.", "The third prompt."]) {
      await converse({
        conversation_id,
        user_prompt: prompt,
        answers: [answer_message({ content: [text_block(`The reply to ${prompt}`)] })],
      });
    }
    expect(sent_message_body(2).messages.map(text_of_message)).toEqual([
      text_of_message(render_conversation_opening()),
      "The first prompt.",
      "The reply to The first prompt.",
      "The second prompt.",
      "The reply to The second prompt.",
      "The third prompt.",
    ]);
  });

  test("Context-window overflow surfaces as `context_exhausted` (`model_context_window_exceeded`)", async () => {
    const creator = scripted_creator([message_of({ stop_reason: "model_context_window_exceeded", content: [] })]);
    expect(await drive_tool_loop(creator.create_message, [], unexpected_dispatch)).toEqual({ status: "context_exhausted" });
  });
});
