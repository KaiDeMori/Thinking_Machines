import "fake-indexeddb/auto";

import Anthropic from "@anthropic-ai/sdk";
import { expectTypeOf, type Mock, type MockInstance } from "vitest";

import type { Navigate } from "@src/app_router";
import {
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
  otis_conversation_thinking_config,
  otis_model,
  otis_model_max_tokens,
  otis_reasoning_effort,
  otis_thinking_config,
  otis_thinking_display,
  otis_thinking_type,
  selectable_otis_model_ids,
  type Auxiliary_model_id,
  type Online_model_id,
} from "@src/anthropic/anthropic_models";
import type {
  Cache_control,
  Message,
  Message_create_params,
  Message_param,
  Refusal_stop_details,
  Stop_reason,
  Text_block_param,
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
} from "@src/anthropic/call_model";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { classify_model_response, classify_request_failure } from "@src/anthropic/model_response_outcome";
import { record_model_usage } from "@src/anthropic/record_model_usage";
import { request_side_call, type Side_call_options } from "@src/anthropic/side_call";
import { compute_record_cost } from "@src/anthropic/usage_analysis";
import { read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { request_sort_proposal } from "@src/conversation_history/sort_proposal";
import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { assemble_otis_prompt, type Otis_prompt_input } from "@src/otis/otis_prompt_assembler";
import { find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import { build_online_coupled_bundle } from "@src/otis/realm_tools";
import {
  is_recall_message,
} from "@src/otis/recall_message";
import { run_otis_turn, type Run_otis_turn_options } from "@src/otis/run_otis_turn";
import { run_ruse_generator_flow, type Ruse_generator_outcome } from "@src/otis/ruse_generator_flow";
import type { Tool_bundle } from "@src/otis/tool_composition";
import {
  create_conversation,
  read_conversation_by_id,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { write_person_information } from "@src/storage/person_information_store";
import { language_storage_key, write_language } from "@src/storage/preference_store";
import {
  anthropic_api_key_storage_key,
  read_API_key_removal_flag,
  read_cache_enabled,
  read_cache_TTL,
  read_stored_api_key,
  write_cache_enabled,
  write_cache_TTL,
  write_selected_otis_model,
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
    log_model_error: call_trace.traced("log_model_error", original.log_model_error),
  };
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
  intent_id?: Intent_id;
  answers?: Scripted_answer[];
  API_key?: string;
}

interface Technical_config_view {
  mount_point: HTMLElement;
  cache_select: HTMLSelectElement;
}

interface Meet_otis_view {
  mount_point: HTMLElement;
  navigate: Mock<Navigate>;
  prompt_input: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
  composer: HTMLElement;
}

// A page renders through IndexedDB and a machine that runs other work at the same time can be slow, so waits and tests get a generous ceiling. A passing test never waits for it.
vi.setConfig({ testTimeout: 30_000 });

function wait_until<Result_type>(assertion: () => Result_type | Promise<Result_type>): Promise<Result_type> {
  return vi.waitFor(assertion, { timeout: 15_000, interval: 25 });
}

let console_warn_spy: MockInstance<typeof console.warn>;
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

function api_error_of(status: number, error_type = "api_error"): InstanceType<typeof Anthropic.APIError> {
  return Anthropic.APIError.generate(
    status,
    { type: "error", error: { type: error_type, message: `Generated failure ${status}.` } },
    undefined,
    new Headers({ "request-id": "req_generated" }),
  );
}

function selectable_model_other_than(...excluded: string[]): Online_model_id {
  const found = selectable_otis_model_ids.find((model_id) => !excluded.includes(model_id));
  if (!found) throw new Error("every selectable model is excluded");
  return found;
}

const alternative_model = selectable_model_other_than(otis_model);
const second_alternative_model = selectable_model_other_than(otis_model, alternative_model);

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

function custom_tools_of(body: Wire_body): Wire_tool[] {
  return (body.tools ?? []).filter((tool) => tool.input_schema !== undefined);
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
    documents: [],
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
    cache_select: query_required<HTMLSelectElement>(mount_point, "#cache_config_select"),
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

beforeEach(async () => {
  localStorage.clear();
  await delete_all_databases();
  sdk_transport.constructions.length = 0;
  sdk_transport.requests.length = 0;
  sdk_transport.answers.length = 0;
  sdk_transport.unscripted_urls.length = 0;
  call_trace.events.length = 0;
  vi.clearAllMocks();
  vi.stubEnv("DEV", false);
  alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  // Every model response prints a `[usage]` line through `console.log`, which would flood the test output.
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  console_warn_spy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  clear_fixed_actions();
});

afterEach(() => {
  const unscripted_urls = [...sdk_transport.unscripted_urls];
  for (const element of mounted_elements.splice(0)) element.remove();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  expect(unscripted_urls).toEqual([]);
});

function first_call_of<Parameters_type extends unknown[]>(mock: { mock: { calls: Parameters_type[] } }): Parameters_type {
  const call = mock.mock.calls[0];
  if (!call) throw new Error("the function was never called");
  return call;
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

describe("Models", () => {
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

  test("A call that needs online tools cannot be handed a model that does not support them", () => {
    type Auxiliary_with_online_tools = { model: Auxiliary_model_id; online: true; instruction: string; max_tokens: number };
    type Online_with_online_tools = { model: Online_model_id; online: true; instruction: string; max_tokens: number };
    expectTypeOf<Auxiliary_with_online_tools>().not.toExtend<Call_model_options>();
    expectTypeOf<Auxiliary_with_online_tools>().not.toExtend<Side_call_options>();
    expectTypeOf<Online_with_online_tools>().toExtend<Call_model_options>();
    expectTypeOf<Online_with_online_tools>().toExtend<Side_call_options>();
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

describe("Configuration", () => {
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
});

describe("Round-trip handling", () => {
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
});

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

  test("When caching is disabled, there is no cache read on that request", async () => {
    write_cache_enabled(false);
    await converse({ conversation_id: next_conversation_id() });
    expect(JSON.stringify(sent_message_body()).includes("cache_control")).toBe(false);
  });
});

function fail_every_storage_write(): void {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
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

  test("A failure anywhere in the recording path is caught and reported via `console.warn`", () => {
    // Only a hand edit or an interrupted write leaves a ledger that cannot be parsed, so it is stored directly.
    localStorage.setItem(usage_records_storage_key, "this is not JSON");
    record_model_usage(message_of(), { purpose: "test", round: 0 });
    expect(console_warn_spy.mock.calls.map((call) => call[0])).toEqual(["record_model_usage failed"]);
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
});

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

  test("If the server sends the stop reason `compaction`, `classify_model_response` throws from its default case", () => {
    expect(() => classify_model_response(message_of({ stop_reason: "compaction" }))).toThrow(/compaction/);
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
});

async function custom_tools_of_the_main_turns(): Promise<Wire_tool[]> {
  write_stored_api_key(person_API_key);
  await converse({ conversation_id: next_conversation_id(), intent_id: "talked_about" });
  await send_meet_otis_message();
  return message_requests().flatMap((request) => custom_tools_of(request.body as Wire_body));
}

const web_search_use_block = { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "something" } };

describe("Custom tools and structured outputs", () => {
  test("Every one of Otis's custom tools is `strict: true`", async () => {
    const custom_tools = await custom_tools_of_the_main_turns();
    expect({
      custom_tools_seen: custom_tools.length > 0,
      not_strict: custom_tools.filter((tool) => tool.strict !== true).map((tool) => tool.name),
    }).toEqual({ custom_tools_seen: true, not_strict: [] });
  });
});

describe("Server-side online tools", () => {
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

  test("A request never holds the online tools without the rules that discipline them", () => {
    const without_the_realm = build_online_coupled_bundle([], undefined);
    const with_the_realm = build_online_coupled_bundle([], { name: "online", description: "A test realm.", body: "A test body." });
    const carries_online_tools = (bundle: Tool_bundle): boolean => bundle.tools.some((tool) => tool.name === "web_search");
    expect([carries_online_tools(without_the_realm), carries_online_tools(with_the_realm)]).toEqual([false, true]);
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

function removal_events(): string[] {
  return call_trace.events.filter(
    (event) => event === "log_model_error" || event === "remove_confirmed_invalid_API_key",
  );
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

  test("The same removal that clears the stored entry also sets the API key removal flag, `otis_dio_API_key_removal_flag`", () => {
    write_stored_api_key(person_API_key);
    remove_confirmed_invalid_API_key(person_API_key, api_error_of(401));
    expect({
      entry: read_stored_api_key(),
      flag_entry: localStorage.getItem("otis_dio_API_key_removal_flag"),
      flag: read_API_key_removal_flag(),
    }).toEqual({ entry: null, flag_entry: "true", flag: true });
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
});
