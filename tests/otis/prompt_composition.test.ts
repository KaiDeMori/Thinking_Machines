import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { Navigate } from "@src/app_router";
import type { Text_tool_result, Tool_result_payload } from "@src/anthropic/anthropic_client_seam";
import {
  otis_model,
  otis_model_max_tokens,
  otis_reasoning_effort,
  otis_thinking_type,
  selectable_otis_model_ids,
  selectable_reasoning_efforts,
  type Online_model_id,
} from "@src/anthropic/anthropic_models";
import type {
  Message,
  Message_param,
  Named_tool_union,
  Refusal_stop_details,
  Stop_reason,
  Text_block_param,
  Tool_use_block,
  Usage,
  Web_fetch_tool_result_block,
} from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import {
  conversation_history_read_tool_name,
  evaluate_conversation_history_read_tool,
} from "@src/conversation_history/conversation_history_read_tools";
import { active_locale_id, current_UI_strings } from "@src/localisation/current_UI_strings";
import { apply_document_language } from "@src/localisation/document_language";
import { locale_options, type Locale_id } from "@src/localisation/locale";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  compose_new_user_message,
  registered_conversation_turn,
  replayed_prefix_from_turns,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { evaluate_flow_stream, flow_stream_tool } from "@src/otis/flow_streaming_tools";
import { compose_rather_not_say_user_message, render_meeting_note } from "@src/otis/meeting_note";
import { render_message_timestamp_block } from "@src/otis/message_timestamp";
import { available_intents, find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import {
  build_online_coupled_bundle,
  realm_registry,
  realm_tool_bundle,
  type Realm_entry,
} from "@src/otis/realm_tools";
import { otis_tool_bundles, type Tool_bundle } from "@src/otis/tool_composition";
import { create_turn_write_set, type Turn_write_set } from "@src/otis/turn_write_set";
import {
  fetch_web_page_max_tokens,
  interpret_web_fetch_tool_result,
  web_fetch_tool,
  web_fetch_tool_bundle,
} from "@src/otis/web_fetch_tool";
import { render_meet_otis_step } from "@src/pages/onboarding/meet_otis_step";
import { create_conversation, type Stored_turn } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { write_language } from "@src/storage/preference_store";
import {
  write_selected_otis_model,
  write_selected_reasoning_effort,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { fixed_action_slot } from "@src/ui/fixed_actions";
import manual_markdown from "../../documentation/Otis_Manual.md?raw";

interface Wire_request {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
}

type Scripted_answer = (request: Wire_request) => Response | Promise<Response>;

// Everything the stubbed SDK transport sees and answers lives here, hoisted so the module mock below can reach it.
const sdk_transport = vi.hoisted(() => ({
  requests: [] as Wire_request[],
  answers: [] as Scripted_answer[],
  unscripted_urls: [] as string[],
}));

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
      super({ ...options, maxRetries: 0, fetch: test_fetch });
    }
  }
  return { ...original, default: Client_with_test_transport };
});

// The manual is the imported file; a test that needs a manual without text sets the override.
const manual_override = vi.hoisted(() => ({ text: null as string | null }));

vi.mock("@src/otis/otis_manual_tool", async (import_original) => {
  const original = await import_original<typeof import("@src/otis/otis_manual_tool")>();
  return {
    ...original,
    evaluate_read_otis_manual: (): Text_tool_result =>
      manual_override.text === null
        ? original.evaluate_read_otis_manual()
        : { text: manual_override.text, is_error: false },
  };
});

// enable_online_mode is a constant edited by hand; a test that needs online mode off sets the override, and the constant applies otherwise. The getter is read on every use, so the override reaches the code at call time.
const online_mode_override = vi.hoisted(() => ({ off: false }));

vi.mock("@src/anthropic/anthropic_models", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_models")>();
  return {
    ...original,
    get enable_online_mode() {
      return online_mode_override.off ? false : original.enable_online_mode;
    },
  };
});

interface Wire_tool {
  name: string;
  type?: string;
  description?: string;
  strict?: boolean;
  input_schema?: Record<string, unknown>;
}

interface Wire_body {
  model: string;
  max_tokens: number;
  messages: Message_param[];
  tools?: Wire_tool[];
  thinking?: Record<string, unknown>;
  output_config?: Record<string, unknown>;
}

interface Message_parts {
  content?: unknown[];
  stop_reason?: Stop_reason;
  stop_details?: Refusal_stop_details;
}

type Web_fetch_error_code = Extract<
  Web_fetch_tool_result_block["content"],
  { type: "web_fetch_tool_result_error" }
>["error_code"];

type Document_source = Extract<Web_fetch_tool_result_block["content"], { type: "web_fetch_result" }>["content"]["source"];

// A page renders through IndexedDB and a machine that runs other work at the same time can be slow, so waits and tests get a generous ceiling. A passing test never waits for it.
vi.setConfig({ testTimeout: 30_000 });

function wait_until<Result_type>(assertion: () => Result_type | Promise<Result_type>): Promise<Result_type> {
  return vi.waitFor(assertion, { timeout: 15_000, interval: 25 });
}

const fake_API_key_length = 108;

function well_formed_API_key(marker: string): string {
  return anthropic_API_key_prefix + marker.padEnd(fake_API_key_length - anthropic_API_key_prefix.length, "x");
}

const turn_API_key = well_formed_API_key("turn");
// The model the conversation of a test runs on when the test hands one in beside the API key: not the default `otis_model`, which the app's selection stands on while no test writes it, so a request that reads the selection shows.
const alternative_model: Online_model_id =
  selectable_otis_model_ids.find((model_id) => model_id !== otis_model) ?? otis_model;

const koan = "no question\nno task\n.";
const page_URL = "https://example.test/articles/koans";
const page_title = "On koans";
const page_text = "A koan is a question to sit with.\n\nIt is not a riddle to solve.";
const page_result_text = `Title: ${page_title}\nURL: ${page_URL}\n\n${page_text}`;
const PDF_bytes = "JVBERi0xLjcKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoK";

// The conversation so far of a fetch whose URL the person wrote, so the URL guard lets the fetch go ahead.
const conversation_with_the_URL: Message_param[] = [
  { role: "user", content: [{ type: "text", text: `Please read ${page_URL}` }] },
];
const not_in_the_conversation: Text_tool_result = { text: "That URL is not in the conversation.", is_error: true };

const prose_realm: Realm_entry = { name: "calm", description: "A test realm for calm moments.", body: "Be calm." };
const online_realm: Realm_entry = { name: "online", description: "A test realm for the web.", body: "Go online only when asked." };

const mounted_elements: HTMLElement[] = [];
let conversation_counter = 0;

function next_conversation_id(): string {
  conversation_counter += 1;
  return `conversation_${conversation_counter}`;
}

function queue_answers(...answers: Scripted_answer[]): void {
  sdk_transport.answers.push(...answers);
}

function JSON_response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function usage_of(): Usage {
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
  };
}

function text_block(text: string): { type: "text"; text: string; citations: null } {
  return { type: "text", text, citations: null };
}

function message_of(parts: Message_parts = {}): Message {
  return {
    id: "msg_scripted",
    container: null,
    content: (parts.content ?? [text_block("A reply.")]) as Message["content"],
    context_management: null,
    diagnostics: null,
    model: otis_model,
    role: "assistant",
    stop_details: parts.stop_details ?? null,
    stop_reason: parts.stop_reason ?? "end_turn",
    stop_sequence: null,
    type: "message",
    usage: usage_of(),
  };
}

function answer_message(parts: Message_parts = {}): Scripted_answer {
  return () => JSON_response(message_of(parts));
}

function answer_error(status: number): Scripted_answer {
  return () =>
    JSON_response({ type: "error", error: { type: "api_error", message: `Scripted failure ${status}.` } }, status);
}

function message_requests(): Wire_request[] {
  return sdk_transport.requests.filter((request) => new URL(request.url).pathname === "/v1/messages");
}

function sent_message_body(index = 0): Wire_body {
  const request = message_requests()[index];
  if (!request) throw new Error(`no message request was sent at position ${index}`);
  return request.body as Wire_body;
}

function text_source(data: string): Document_source {
  return { type: "text", media_type: "text/plain", data };
}

function PDF_source(data: string): Document_source {
  return { type: "base64", media_type: "application/pdf", data };
}

function fetch_result_block(
  parts: { url?: string; title?: string | null; source?: Document_source } = {},
): Web_fetch_tool_result_block {
  return {
    type: "web_fetch_tool_result",
    tool_use_id: "srvtoolu_fetch",
    content: {
      type: "web_fetch_result",
      url: parts.url ?? page_URL,
      retrieved_at: "2026-10-16T12:00:00Z",
      content: {
        type: "document",
        title: parts.title === undefined ? page_title : parts.title,
        citations: null,
        source: parts.source ?? text_source(page_text),
      },
    },
  };
}

function fetch_error_block(error_code: Web_fetch_error_code): Web_fetch_tool_result_block {
  return {
    type: "web_fetch_tool_result",
    tool_use_id: "srvtoolu_fetch",
    content: { type: "web_fetch_tool_result_error", error_code },
  };
}

const fetch_use_block = { type: "server_tool_use", id: "srvtoolu_fetch", name: "web_fetch", input: { url: page_URL } };

const search_use_block = { type: "server_tool_use", id: "srvtoolu_search", name: "web_search", input: { query: "koans" } };

// A native web_search result in a response, one result with its URL.
function search_result_block(url: string): Record<string, unknown> {
  return {
    type: "web_search_tool_result",
    tool_use_id: "srvtoolu_search",
    content: [{ type: "web_search_result", url, title: "Found by the search", encrypted_content: "opaque", page_age: null }],
  };
}

// The reply of a fetch request that ran its fetch: the server's call, its results, and the one word the request asks for.
function answer_fetched(...result_blocks: Web_fetch_tool_result_block[]): Scripted_answer {
  return answer_message({ content: [fetch_use_block, ...result_blocks, text_block("fetched")] });
}

function tool_use_of(id: string, name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id, name, input };
}

function web_fetch_call(url: string): Tool_use_block {
  return tool_use_of("toolu_fetch", "web_fetch", { url });
}

function dispatch_of(bundle: Tool_bundle): NonNullable<Tool_bundle["dispatch"]> {
  if (!bundle.dispatch) throw new Error("the bundle has no dispatch");
  return bundle.dispatch;
}

// The custom web_fetch, called as the tool loop calls it, with the conversation so far: the person wrote the page's URL, unless a test hands in another conversation.
function call_web_fetch(
  url: string,
  conversation_so_far: readonly Message_param[] = conversation_with_the_URL,
): Promise<Tool_result_payload> {
  return dispatch_of(web_fetch_tool_bundle(turn_API_key, alternative_model))(web_fetch_call(url), conversation_so_far);
}

async function flow_stream(
  kind: string,
  key: string | null,
  parts: {
    write_set?: Turn_write_set;
    active_conversation_id?: string;
    conversation_so_far?: readonly Message_param[];
  } = {},
): Promise<Text_tool_result> {
  return evaluate_flow_stream(
    tool_use_of("toolu_flow", "flow_stream", { kind, key }),
    parts.active_conversation_id ?? "conversation_active",
    parts.write_set ?? create_turn_write_set(),
    turn_API_key,
    alternative_model,
    parts.conversation_so_far ?? conversation_with_the_URL,
  );
}

// The tool's kind of definition as the request carries it: a native tool has its versioned type, a custom tool has none.
function tool_kinds_of(tools: readonly (Named_tool_union | Wire_tool)[]): string[] {
  return tools.map((tool) => {
    const type = "type" in tool ? tool.type : undefined;
    return typeof type === "string" && type !== "custom" ? `${tool.name}: native` : `${tool.name}: custom`;
  });
}

function realm_names_of(tools: readonly (Named_tool_union | Wire_tool)[]): unknown {
  const read_realm = tools.find((tool) => tool.name === "read_realm");
  if (!read_realm || !("input_schema" in read_realm) || !read_realm.input_schema) return null;
  const properties = read_realm.input_schema.properties as { realm_name?: { enum?: unknown } } | undefined;
  return properties?.realm_name?.enum ?? null;
}

function tool_results_of(body: Wire_body): unknown[] {
  const last_message = body.messages[body.messages.length - 1];
  if (!last_message || typeof last_message.content === "string") return [];
  return last_message.content.flatMap((block) =>
    block.type === "tool_result"
      ? [{ tool_use_id: block.tool_use_id, content: block.content, is_error: block.is_error }]
      : [],
  );
}

async function store_previous_conversation(
  conversation_id: string,
  exchange: { user_prompt: string; reply: string },
): Promise<void> {
  await create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  const turn: Stored_turn = {
    turn_id: `turn_of_${conversation_id}`,
    intent_id: "discuss",
    user_prompt: exchange.user_prompt,
    turn_status: "complete",
    created_at: "2026-10-01T10:00:00.000Z",
    messages: [
      { role: "user", content: exchange.user_prompt },
      { role: "assistant", content: [{ type: "text", text: exchange.reply }] },
    ],
    message_id: `msg_of_${conversation_id}`,
  };
  await commit_conversation_turn({ conversation_id, turn, tool_results: [], staged_steps: [] });
}

async function run_conversation_turn(
  answers: Scripted_answer[],
  parts: { intent_id?: Intent_id; user_prompt?: string } = {},
): Promise<Conversation_turn_result> {
  const conversation_id = next_conversation_id();
  const intent_id = parts.intent_id ?? "discuss";
  await create_conversation({
    conversation_id,
    intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  const intent = find_intent_by_id(intent_id);
  if (!intent) throw new Error(`no intent with the id ${intent_id}`);
  queue_answers(...answers);
  start_conversation_turn({
    api_key: turn_API_key,
    conversation_id,
    intent,
    user_prompt: parts.user_prompt ?? "A question.",
  });
  const registered = registered_conversation_turn(conversation_id);
  if (!registered) throw new Error("the conversation turn was not registered");
  return registered.result;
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

async function send_meet_otis_message(answers: Scripted_answer[]): Promise<void> {
  queue_answers(...answers);
  const mount_point = mount_point_for_test();
  render_meet_otis_step(mount_point, vi.fn<Navigate>());
  const prompt_input = await wait_until(() => query_required<HTMLTextAreaElement>(mount_point, "textarea"));
  const composer = prompt_input.parentElement;
  if (!composer) throw new Error("the prompt input has no composer");
  prompt_input.value = "Hello there.";
  prompt_input.dispatchEvent(new Event("input", { bubbles: true }));
  query_required<HTMLButtonElement>(mount_point, "button[data-send-shortcut]").click();
  await wait_until(() => {
    expect(message_requests().length).toBeGreaterThan(0);
    expect(composer.hidden).toBe(false);
  });
}

const message_timestamp_module_URL = pathToFileURL(resolve(import.meta.dirname, "../../src/otis/message_timestamp.ts")).href;

interface Rendered_in_time_zone {
  time_zone: string;
  blocks: Text_block_param[];
}

// Inside this Vitest worker thread a TZ set on process.env never reaches Date: the worker's environment is a copy, and Node re-reads the zone only when the process's own environment changes. So the renderer runs in a Node process of its own, started with TZ in its environment before any Date exists in it, and that process reports the zone it ran in beside the blocks.
function render_in_time_zone(time_zone: string, instants: readonly string[]): Rendered_in_time_zone {
  const script = [
    `const { render_message_timestamp_block } = await import(${JSON.stringify(message_timestamp_module_URL)});`,
    `const blocks = ${JSON.stringify(instants)}.map((instant) => render_message_timestamp_block(new Date(instant)));`,
    "process.stdout.write(JSON.stringify({ time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone, blocks }));",
  ].join("\n");
  const child = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", "--input-type=module", "--eval", script],
    { env: { ...process.env, TZ: time_zone }, encoding: "utf8" },
  );
  if (child.status !== 0) throw new Error(`the renderer did not run in ${time_zone}: ${child.stderr || child.error?.message}`);
  return JSON.parse(child.stdout) as Rendered_in_time_zone;
}

// The weekday of an instant in UTC, from Intl rather than from the code under test.
function UTC_weekday_of(instant: string): string {
  return new Date(instant).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

// A block's local date and time and its weekday, without the offset, which is the zone of the machine that runs the test; a text of another shape is returned whole, so the comparison shows it.
function local_date_time_and_weekday(block: Text_block_param): string {
  const match = /^<message_timestamp>(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})[+-]\d{2}:\d{2} (\S+)<\/message_timestamp>$/.exec(block.text);
  return match ? `${match[1]} ${match[2]}` : block.text;
}

// What the Appearance page does when the person picks a language.
function select_interface_language(locale_id: Locale_id): void {
  write_language(locale_id);
  apply_document_language();
}

function message_timestamp_texts_of(messages: readonly Message_param[]): string[] {
  return messages.flatMap((message) =>
    typeof message.content === "string"
      ? []
      : message.content.flatMap((block) =>
          block.type === "text" && block.text.startsWith("<message_timestamp>") ? [block.text] : [],
        ),
  );
}

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  localStorage.clear();
  sdk_transport.requests.length = 0;
  sdk_transport.answers.length = 0;
  sdk_transport.unscripted_urls.length = 0;
  manual_override.text = null;
  online_mode_override.off = false;
  // The development flag would hold every reply back before it is stored.
  vi.stubEnv("DEV", false);
  vi.spyOn(window, "alert").mockImplementation(() => undefined);
  // Every model response prints a `[usage]` line through `console.log`, which would flood the test output.
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  for (const position of ["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const) {
    fixed_action_slot(position).replaceChildren();
  }
});

afterEach(() => {
  const unscripted_urls = [...sdk_transport.unscripted_urls];
  for (const element of mounted_elements.splice(0)) element.remove();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  expect(unscripted_urls).toEqual([]);
});

describe("The conversation", () => {
  // A Date built from local parts shows its own date, time and weekday in whatever zone the run has; only the offset is the machine's, so it is matched by its shape.
  const sent_on_Saturday_at_ten = new Date(2026, 9, 17, 10, 0);
  const block_of_Saturday_at_ten = {
    type: "text",
    text: expect.stringMatching(/^<message_timestamp>2026-10-17T10:00[+-]\d{2}:\d{2} Saturday<\/message_timestamp>$/),
  };

  test('`render_message_timestamp_block(sent_at)` returns `{ type: "text", text }`, where text is `<message_timestamp>YYYY-MM-DDTHH:MM±HH:MM Weekday</message_timestamp>`: the ISO part as before, one space, the weekday, nothing else', () => {
    // The documented example and the moment of the change in a known zone, to the character; and a Date of this run's zone, built from local parts.
    expect({
      in_Berlin: render_in_time_zone("Europe/Berlin", ["2026-10-14T22:19:42.500Z", "2026-10-17T08:00:00Z"]),
      in_this_run: render_message_timestamp_block(new Date(2026, 9, 15, 0, 19, 42, 500)),
    }).toStrictEqual({
      in_Berlin: {
        time_zone: "Europe/Berlin",
        blocks: [
          { type: "text", text: "<message_timestamp>2026-10-15T00:19+02:00 Thursday</message_timestamp>" },
          { type: "text", text: "<message_timestamp>2026-10-17T10:00+02:00 Saturday</message_timestamp>" },
        ],
      },
      in_this_run: {
        type: "text",
        text: expect.stringMatching(/^<message_timestamp>2026-10-15T00:19[+-]\d{2}:\d{2} Thursday<\/message_timestamp>$/),
      },
    });
  });

  test("Local noon on 2026-10-12 through 2026-10-18 gives Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday, in English whatever the selected language", () => {
    const local_noons = [12, 13, 14, 15, 16, 17, 18].map((day) => new Date(2026, 9, day, 12, 0));
    const seven_English_weekdays = [
      "2026-10-12T12:00 Monday",
      "2026-10-13T12:00 Tuesday",
      "2026-10-14T12:00 Wednesday",
      "2026-10-15T12:00 Thursday",
      "2026-10-16T12:00 Friday",
      "2026-10-17T12:00 Saturday",
      "2026-10-18T12:00 Sunday",
    ];
    const document_language = document.documentElement.lang;
    try {
      const rendered_per_language = locale_options.map(({ id }) => {
        select_interface_language(id);
        return {
          selected_language: active_locale_id(),
          rendered: local_noons.map((sent_at) => local_date_time_and_weekday(render_message_timestamp_block(sent_at))),
        };
      });
      expect(rendered_per_language).toEqual([
        { selected_language: "english", rendered: seven_English_weekdays },
        { selected_language: "deutsch", rendered: seven_English_weekdays },
        { selected_language: "espanol", rendered: seven_English_weekdays },
      ]);
    } finally {
      document.documentElement.lang = document_language;
    }
  });

  test("Day boundary, positive offset: 2026-10-16T23:30Z at +02:00 gives `2026-10-17T01:30+02:00 Saturday`, though it is Friday in UTC", () => {
    const instant = "2026-10-16T23:30:00Z";
    expect({ ...render_in_time_zone("Europe/Berlin", [instant]), UTC_weekday: UTC_weekday_of(instant) }).toEqual({
      time_zone: "Europe/Berlin",
      blocks: [{ type: "text", text: "<message_timestamp>2026-10-17T01:30+02:00 Saturday</message_timestamp>" }],
      UTC_weekday: "Friday",
    });
  });

  test("Day boundary, negative offset: 2026-10-17T03:00Z at -07:00 gives `2026-10-16T20:00-07:00 Friday`, though it is Saturday in UTC", () => {
    const instant = "2026-10-17T03:00:00Z";
    expect({ ...render_in_time_zone("America/Los_Angeles", [instant]), UTC_weekday: UTC_weekday_of(instant) }).toEqual({
      time_zone: "America/Los_Angeles",
      blocks: [{ type: "text", text: "<message_timestamp>2026-10-16T20:00-07:00 Friday</message_timestamp>" }],
      UTC_weekday: "Saturday",
    });
  });

  test("`compose_new_user_message` carries the block with the weekday, behind the context window mark when one is passed", () => {
    const prompt_block = { type: "text", text: "A question." };
    expect({
      without_a_mark: compose_new_user_message("A question.", sent_on_Saturday_at_ten),
      with_noon: compose_new_user_message("A question.", sent_on_Saturday_at_ten, "noon"),
      with_dusk: compose_new_user_message("A question.", sent_on_Saturday_at_ten, "dusk"),
    }).toEqual({
      without_a_mark: { role: "user", content: [block_of_Saturday_at_ten, prompt_block] },
      with_noon: {
        role: "user",
        content: [{ type: "text", text: "<context_window>noon</context_window>" }, block_of_Saturday_at_ten, prompt_block],
      },
      with_dusk: {
        role: "user",
        content: [{ type: "text", text: "<context_window>dusk</context_window>" }, block_of_Saturday_at_ten, prompt_block],
      },
    });
  });

  test("`compose_rather_not_say_user_message(label, sent_at)`: the first block is the same block with the weekday, then the label, then the meeting note", () => {
    const label = current_UI_strings().onboarding.meet_otis.rather_not_say_button;
    expect(compose_rather_not_say_user_message(label, sent_on_Saturday_at_ten)).toEqual({
      role: "user",
      content: [block_of_Saturday_at_ten, { type: "text", text: label }, { type: "text", text: render_meeting_note() }],
    });
  });

  test("`replayed_prefix_from_turns` replays stored turns verbatim: a stored block without a weekday stays without one; only the new user message carries the weekday", async () => {
    const stored_turn = (position: string, message_timestamp: string, created_at: string): Stored_turn => ({
      turn_id: `turn_${position}`,
      intent_id: "discuss",
      user_prompt: `The ${position} question.`,
      turn_status: "complete",
      created_at,
      messages: [
        { role: "user", content: [{ type: "text", text: message_timestamp }, { type: "text", text: `The ${position} question.` }] },
        { role: "assistant", content: [{ type: "text", text: `The ${position} reply.` }] },
      ],
      message_id: `msg_${position}`,
    });
    const first_turn = stored_turn("first", "<message_timestamp>2026-10-15T00:19+02:00</message_timestamp>", "2026-10-14T22:19:00.000Z");
    const second_turn = stored_turn("second", "<message_timestamp>2026-10-15T09:30+02:00</message_timestamp>", "2026-10-15T07:30:00.000Z");
    const stored_messages = [...first_turn.messages, ...second_turn.messages];
    const conversation_id = next_conversation_id();
    const intent = find_intent_by_id("discuss");
    if (!intent) throw new Error("no intent with the id discuss");
    await create_conversation({
      conversation_id,
      intent_id: intent.intent_id,
      conversation_opening: render_conversation_opening(),
      settings: { model: "claude-opus-5" },
    });
    for (const turn of [first_turn, second_turn]) {
      await commit_conversation_turn({ conversation_id, turn, tool_results: [], staged_steps: [] });
    }
    queue_answers(answer_message());
    start_conversation_turn({ api_key: turn_API_key, conversation_id, intent, user_prompt: "A question." });
    const registered = registered_conversation_turn(conversation_id);
    if (!registered) throw new Error("the conversation turn was not registered");
    const result = await registered.result;
    const request_messages = sent_message_body().messages;
    expect({
      result: result.kind,
      replayed_prefix: replayed_prefix_from_turns([first_turn, second_turn]),
      replayed_in_the_request: request_messages.slice(1, 1 + stored_messages.length),
      message_timestamps_in_the_request: message_timestamp_texts_of(request_messages),
    }).toEqual({
      result: "reply_ready",
      replayed_prefix: stored_messages,
      replayed_in_the_request: stored_messages,
      message_timestamps_in_the_request: [
        "<message_timestamp>2026-10-15T00:19+02:00</message_timestamp>",
        "<message_timestamp>2026-10-15T09:30+02:00</message_timestamp>",
        expect.stringMatching(
          /^<message_timestamp>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[+-]\d{2}:\d{2} (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)<\/message_timestamp>$/,
        ),
      ],
    });
  });
});

describe("Tools per turn", () => {
  test("The conversation turn carries `web_fetch` as a custom tool, and the native `web_fetch` is not in it", async () => {
    const result = await run_conversation_turn([answer_message()]);
    const tools = sent_message_body().tools ?? [];
    expect({
      result: result.kind,
      web_fetch_tools: tools.filter((tool) => tool.name === "web_fetch"),
      native_web_fetch_tools: tools.filter((tool) => tool.type?.startsWith("web_fetch_")),
    }).toEqual({
      result: "reply_ready",
      web_fetch_tools: [web_fetch_tool],
      native_web_fetch_tools: [],
    });
  });

  // Every conversation turn is the turn of one intent, so the turn of every intent is asserted.
  test("The native tools run on Anthropic's servers: `code_execution` on every conversation turn, and `web_search` with the online realm", async () => {
    const turns: unknown[] = [];
    for (const intent of available_intents) {
      const request_index = message_requests().length;
      const result = await run_conversation_turn([answer_message()], { intent_id: intent.intent_id });
      const tools = sent_message_body(request_index).tools ?? [];
      const realm_names = realm_names_of(tools);
      turns.push({
        intent_id: intent.intent_id,
        result: result.kind,
        native_tools: tool_kinds_of(tools).filter((kind) => kind.endsWith(": native")),
        online_realm_listed: Array.isArray(realm_names) && realm_names.includes("online"),
      });
    }
    expect(turns).toEqual(
      available_intents.map((intent) => ({
        intent_id: intent.intent_id,
        result: "reply_ready",
        native_tools: ["web_search: native", "code_execution: native"],
        online_realm_listed: true,
      })),
    );
  });

  test("Meet-Otis carries the notebook bundle, the person-information bundle, the realm bundle without the online realm, and its own `end_meeting` bundle", async () => {
    write_stored_api_key(turn_API_key);
    await send_meet_otis_message([answer_message()]);
    const tools = sent_message_body().tools ?? [];
    const otis_tool_names = otis_tool_bundles(create_turn_write_set()).flatMap((bundle) =>
      bundle.tools.map((tool) => tool.name),
    );
    const realm_names = realm_names_of(tools);
    expect({
      tool_names: tools.map((tool) => tool.name),
      realm_names_without_the_online_realm: Array.isArray(realm_names) && !realm_names.includes("online"),
    }).toEqual({
      tool_names: [...otis_tool_names, "read_realm", "end_meeting"],
      realm_names_without_the_online_realm: true,
    });
  });

  test("The flow streaming bundle and the realm bundle receive the turn's API key from `run_conversation_turn`, as the ruse_generator bundle does", async () => {
    const result = await run_conversation_turn(
      [
        answer_message({
          stop_reason: "tool_use",
          content: [
            tool_use_of("toolu_flow", "flow_stream", { kind: "web_page", key: page_URL }),
            tool_use_of("toolu_fetch", "web_fetch", { url: page_URL }),
          ],
        }),
        answer_fetched(fetch_result_block()),
        answer_fetched(fetch_result_block()),
        answer_message(),
      ],
      { user_prompt: `Please read ${page_URL}` },
    );
    const fetch_requests = message_requests().slice(1, 3);
    expect({
      result: result.kind,
      fetch_request_tools: fetch_requests.map((request) => (request.body as Wire_body).tools?.map((tool) => tool.name)),
      fetch_request_API_keys: fetch_requests.map((request) => request.headers.get("x-api-key")),
      tool_results: tool_results_of(sent_message_body(3)),
    }).toEqual({
      result: "reply_ready",
      fetch_request_tools: [["web_fetch"], ["web_fetch"]],
      fetch_request_API_keys: [turn_API_key, turn_API_key],
      tool_results: [
        { tool_use_id: "toolu_flow", content: `${page_result_text}\n\n${koan}`, is_error: false },
        { tool_use_id: "toolu_fetch", content: page_result_text, is_error: false },
      ],
    });
  });
});

describe("Realms — a tools concern", () => {
  test("The online realm is coupled with its tools, the native `web_search` and the custom `web_fetch`, so the realm and its tools are present together or not at all", () => {
    const with_the_realm = build_online_coupled_bundle([prose_realm], online_realm, turn_API_key, alternative_model);
    const without_the_realm = build_online_coupled_bundle([prose_realm], undefined, turn_API_key, alternative_model);
    expect({
      with_the_realm: {
        tools: tool_kinds_of(with_the_realm.tools),
        realm_names: realm_names_of(with_the_realm.tools),
        web_search: with_the_realm.tools.find((tool) => tool.name === "web_search"),
        web_fetch: with_the_realm.tools.find((tool) => tool.name === "web_fetch"),
      },
      without_the_realm: {
        tools: tool_kinds_of(without_the_realm.tools),
        realm_names: realm_names_of(without_the_realm.tools),
      },
    }).toEqual({
      with_the_realm: {
        tools: ["read_realm: custom", "web_search: native", "web_fetch: custom"],
        realm_names: ["calm", "online"],
        web_search: { name: "web_search", type: expect.stringMatching(/^web_search_\d+$/) },
        web_fetch: web_fetch_tool,
      },
      without_the_realm: { tools: ["read_realm: custom"], realm_names: ["calm"] },
    });
  });

  test("The dispatch of the coupled bundle serves `read_realm` and `web_fetch`", async () => {
    const dispatch = dispatch_of(build_online_coupled_bundle([prose_realm], online_realm, turn_API_key, alternative_model));
    queue_answers(answer_fetched(fetch_result_block()));
    const realm_result = await dispatch(tool_use_of("toolu_realm", "read_realm", { realm_name: "online" }));
    const fetch_result = await dispatch(web_fetch_call(page_URL), conversation_with_the_URL);
    expect({ realm_result, fetch_result, fetch_requests: message_requests().length }).toEqual({
      realm_result: { text: "Go online only when asked.", is_error: false },
      fetch_result: { text: page_result_text, is_error: false },
      fetch_requests: 1,
    });
  });

  test("The meeting's realm bundle, `realm_tool_bundle`, carries every realm except the online realm", () => {
    const registered_names = realm_registry.map((realm) => realm.name);
    expect({
      online_realm_registered: registered_names.includes("online"),
      tools: tool_kinds_of(realm_tool_bundle.tools),
      realm_names: realm_names_of(realm_tool_bundle.tools),
    }).toEqual({
      online_realm_registered: true,
      tools: ["read_realm: custom"],
      realm_names: registered_names.filter((name) => name !== "online"),
    });
  });
});

describe("Flow streaming — a tools concern", () => {
  test("`flow_stream` takes a kind and a key, in four kinds: `manual`, `notebook_page`, `conversation`, and `web_page`", async () => {
    const properties = flow_stream_tool.input_schema.properties as { kind: { enum: readonly string[] }; key: { description: string } };
    expect({
      kinds: properties.kind.enum,
      key_description_names_web_page: properties.key.description.includes("For web_page, the full URL of the web page."),
      unknown_kind: await flow_stream("poem", null),
    }).toEqual({
      kinds: ["manual", "notebook_page", "conversation", "web_page"],
      key_description_names_web_page: true,
      unknown_kind: {
        text: "There is no kind 'poem'. The kinds are: manual, notebook_page, conversation, web_page.",
        is_error: true,
      },
    });
  });

  test("`manual` takes no key", async () => {
    expect({
      without_a_key: await flow_stream("manual", null),
      with_a_key: await flow_stream("manual", "Chapter one"),
    }).toEqual({
      without_a_key: { text: `${manual_markdown.trimEnd()}\n\n${koan}`, is_error: false },
      with_a_key: { text: "The manual has no key. Call flow_stream with kind manual and key null.", is_error: true },
    });
  });

  test("`notebook_page` takes a page's title, read through the turn's write set so a page written earlier in the turn is seen", async () => {
    const write_set = create_turn_write_set();
    await write_set.apply_notebook_effect({ kind: "write", page_title: "Garden", content: "Tomatoes and beans.\n" });
    expect(await flow_stream("notebook_page", "Garden", { write_set })).toEqual({
      text: `Tomatoes and beans.\n\n${koan}`,
      is_error: false,
    });
  });

  test("`conversation` takes a previous conversation's id, rendered as `conversation_history_read` renders it uncapped, without the frame line", async () => {
    await store_previous_conversation("conversation_previous", { user_prompt: "What is a koan?", reply: "A riddle to sit with." });
    const write_set = create_turn_write_set();
    const reading = evaluate_conversation_history_read_tool(
      await write_set.read_history_snapshot("conversation_active"),
      tool_use_of("toolu_read", conversation_history_read_tool_name, {
        conversation_id: "conversation_previous",
        uncapped: true,
      }),
    );
    const frame_line = "Uncapped: everything below is whole.\n\n";
    const flowed = await flow_stream("conversation", "conversation_previous", { write_set });
    expect({
      reading_opens_with_the_frame_line: reading.text.startsWith(frame_line),
      reading_holds_the_exchange: reading.text.includes("Person: What is a koan?") && reading.text.includes("A riddle to sit with."),
      flowed,
    }).toEqual({
      reading_opens_with_the_frame_line: true,
      reading_holds_the_exchange: true,
      flowed: { text: `${reading.text.slice(frame_line.length)}\n\n${koan}`, is_error: false },
    });
  });

  test("`web_page` takes a URL, fetched by `fetch_web_page`, the fetch of the custom `web_fetch`, so its text is that tool's result text", async () => {
    queue_answers(answer_fetched(fetch_result_block()), answer_fetched(fetch_result_block()));
    const flowed = await flow_stream("web_page", page_URL);
    const fetched = await call_web_fetch(page_URL);
    expect({
      flowed,
      fetched,
      same_fetch_request: JSON.stringify(sent_message_body(0)) === JSON.stringify(sent_message_body(1)),
    }).toEqual({
      flowed: { text: `${page_result_text}\n\n${koan}`, is_error: false },
      fetched: { text: page_result_text, is_error: false },
      same_fetch_request: true,
    });
  });

  test("With `enable_online_mode` off, `web_page` fetches nothing, and its result is the one sentence `Online mode is off.`, as an error", async () => {
    online_mode_override.off = true;
    const result = await flow_stream("web_page", page_URL);
    expect({ result, requests: message_requests().length }).toEqual({
      result: { text: "Online mode is off.", is_error: true },
      requests: 0,
    });
  });

  test.each([
    ["manual", async () => flow_stream("manual", null)],
    [
      "notebook_page",
      async () => {
        const write_set = create_turn_write_set();
        await write_set.apply_notebook_effect({ kind: "write", page_title: "Garden", content: "Tomatoes." });
        return flow_stream("notebook_page", "Garden", { write_set });
      },
    ],
    [
      "conversation",
      async () => {
        await store_previous_conversation("conversation_previous", { user_prompt: "A prompt.", reply: "A reply." });
        return flow_stream("conversation", "conversation_previous");
      },
    ],
    [
      "web_page",
      async () => {
        queue_answers(answer_fetched(fetch_result_block()));
        return flow_stream("web_page", page_URL);
      },
    ],
  ])(
    "The result of `flow_stream` is the text, a blank line, and the koan as three lines, `no question`, `no task`, `.`, with nothing after the full stop",
    async (kind, run) => {
      const result = await run();
      expect({ kind, is_error: result.is_error, last_lines: result.text.split("\n").slice(-4) }).toEqual({
        kind,
        is_error: false,
        last_lines: ["", "no question", "no task", "."],
      });
    },
  );

  test.each([
    [
      "a manual with a key",
      async () => flow_stream("manual", "Chapter one"),
      "The manual has no key. Call flow_stream with kind manual and key null.",
    ],
    [
      "a manual without text",
      async () => {
        manual_override.text = "  \n";
        return flow_stream("manual", null);
      },
      "The manual could not be read: its text is empty.",
    ],
    [
      "a notebook page without a title",
      async () => flow_stream("notebook_page", ""),
      "A notebook page needs its title as the key. Call flow_stream with kind notebook_page and the title as key.",
    ],
    [
      "a title that names no page",
      async () => flow_stream("notebook_page", "Nowhere"),
      "There is no notebook page titled 'Nowhere'.",
    ],
    [
      "a notebook page without text",
      async () => {
        const write_set = create_turn_write_set();
        await write_set.apply_notebook_effect({ kind: "write", page_title: "Blank", content: "   " });
        return flow_stream("notebook_page", "Blank", { write_set });
      },
      "The notebook page 'Blank' could not be read: its text is empty.",
    ],
    [
      "a conversation without an id",
      async () => flow_stream("conversation", " "),
      "A conversation needs its conversation_id as the key. Call flow_stream with kind conversation and the conversation_id as key.",
    ],
    [
      "the id of the conversation the turn belongs to",
      async () => flow_stream("conversation", "conversation_active"),
      "That id is this very conversation, which is not on the shelf yet.",
    ],
    [
      "an id that names no conversation",
      async () => flow_stream("conversation", "conversation_unknown"),
      "No previous conversation with the id 'conversation_unknown'. The overview lists every previous conversation with its id.",
    ],
    [
      "a web page without a URL",
      async () => flow_stream("web_page", ""),
      "A web page needs its URL as the key. Call flow_stream with kind web_page and the URL as key.",
    ],
    [
      "a page the fetch could not reach",
      async () => {
        queue_answers(answer_fetched(fetch_error_block("url_not_accessible")));
        return flow_stream("web_page", page_URL);
      },
      "The page could not be fetched: its URL is not accessible.",
    ],
    [
      "a web page without text",
      async () => {
        queue_answers(answer_fetched(fetch_result_block({ source: text_source(" \n\n ") })));
        return flow_stream("web_page", page_URL);
      },
      `The page at '${page_URL}' could not be read: its text is empty.`,
    ],
    [
      "a PDF",
      async () => {
        queue_answers(answer_fetched(fetch_result_block({ source: PDF_source(PDF_bytes) })));
        return flow_stream("web_page", page_URL);
      },
      "PDF content detected.",
    ],
    [
      "a page that was not fetched",
      async () => {
        queue_answers(answer_message({ content: [text_block("No fetch happened.")] }));
        return flow_stream("web_page", page_URL);
      },
      `The page at '${page_URL}' was not fetched.`,
    ],
  ])(
    "A text that cannot be read, a title that names no page, an id that names no conversation, a page that cannot be fetched, is said so in the result",
    async (situation, run, sentence) => {
      expect({ situation, result: await run() }).toEqual({ situation, result: { text: sentence, is_error: true } });
    },
  );

  test("The custom `web_fetch` is strict and takes one input, `url`", async () => {
    const empty_URL_result = await dispatch_of(web_fetch_tool_bundle(turn_API_key, alternative_model))(web_fetch_call("  "));
    expect({
      tool: web_fetch_tool,
      input_names: Object.keys(web_fetch_tool.input_schema.properties as Record<string, unknown>),
      empty_URL_result,
      requests: message_requests().length,
    }).toEqual({
      tool: expect.objectContaining({
        name: "web_fetch",
        strict: true,
        input_schema: expect.objectContaining({
          type: "object",
          additionalProperties: false,
          required: ["url"],
          properties: { url: expect.objectContaining({ type: "string" }) },
        }),
      }),
      input_names: ["url"],
      empty_URL_result: { text: "A web page needs its URL. Call web_fetch with the page's URL as url.", is_error: true },
      requests: 0,
    });
  });

  test("The dispatch of the custom `web_fetch` calls `fetch_web_page`, which makes one `call_model` request with the turn's API key, the fetch request: on the model of the conversation, handed in beside the API key, not on the Otis model selection, with the native `web_fetch` as its one tool, a text that asks for the page and holds the URL on a line of its own, and its own output cap, `fetch_web_page_max_tokens`", async () => {
    // The selection stands on the default and the conversation holds another model, so a request that reads the selection shows.
    write_selected_otis_model(otis_model);
    queue_answers(answer_fetched(fetch_result_block()));
    await call_web_fetch(page_URL);
    const body = sent_message_body();
    const [request_message] = body.messages;
    const request_text = typeof request_message?.content === "string" ? request_message.content : "";
    expect({
      requests: message_requests().length,
      API_key: message_requests()[0]?.headers.get("x-api-key"),
      model: body.model,
      tools: body.tools,
      request_lines: request_text.split("\n"),
      max_tokens: body.max_tokens,
      cap_below_the_turn_cap: body.max_tokens < otis_model_max_tokens,
    }).toEqual({
      requests: 1,
      API_key: turn_API_key,
      model: alternative_model,
      tools: [{ name: "web_fetch", type: expect.stringMatching(/^web_fetch_\d+$/) }],
      request_lines: ["Fetch the page at the URL below with web_fetch, then reply with the one word: fetched.", "", page_URL],
      max_tokens: fetch_web_page_max_tokens,
      cap_below_the_turn_cap: true,
    });
  });

  test("The fetch request thinks as the conversation turn does: it sends the thinking configuration of `otis_thinking_type` and the selected reasoning effort", async () => {
    const selected_effort =
      selectable_reasoning_efforts.find((effort) => effort !== otis_reasoning_effort) ?? otis_reasoning_effort;
    write_selected_reasoning_effort(selected_effort);
    await run_conversation_turn([answer_message()]);
    queue_answers(answer_fetched(fetch_result_block()));
    await call_web_fetch(page_URL);
    const [turn_body, fetch_body] = [sent_message_body(0), sent_message_body(1)];
    expect({
      turn: { thinking_type: turn_body.thinking?.type, effort: turn_body.output_config?.effort },
      fetch_request: { thinking: fetch_body.thinking, effort: fetch_body.output_config?.effort },
    }).toEqual({
      turn: { thinking_type: otis_thinking_type, effort: selected_effort },
      fetch_request: {
        thinking: { type: turn_body.thinking?.type, display: turn_body.thinking?.display },
        effort: selected_effort,
      },
    });
  });

  test("`fetch_web_page` makes the fetch request for a URL that stands verbatim in the conversation so far, in the text of a user message or in a tool result, a native tool's result in the response that holds the call among them", async () => {
    const search_URL = "https://example.test/found-by-the-search";
    const in_a_tool_result: Message_param[] = [
      { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_earlier", content: `See ${page_URL} for more.` }] },
    ];
    queue_answers(answer_fetched(fetch_result_block()), answer_fetched(fetch_result_block()));
    const in_a_user_message = await call_web_fetch(page_URL, conversation_with_the_URL);
    const in_an_earlier_tool_result = await flow_stream("web_page", page_URL, { conversation_so_far: in_a_tool_result });
    const turn = await run_conversation_turn([
      answer_message({
        stop_reason: "tool_use",
        content: [search_use_block, search_result_block(search_URL), tool_use_of("toolu_found", "web_fetch", { url: search_URL })],
      }),
      answer_fetched(fetch_result_block({ url: search_URL })),
      answer_message(),
    ]);
    expect({
      in_a_user_message,
      in_an_earlier_tool_result,
      turn: turn.kind,
      in_a_search_result_of_the_same_response: tool_results_of(sent_message_body(4)),
      requests: message_requests().length,
    }).toEqual({
      in_a_user_message: { text: page_result_text, is_error: false },
      in_an_earlier_tool_result: { text: `${page_result_text}\n\n${koan}`, is_error: false },
      turn: "reply_ready",
      in_a_search_result_of_the_same_response: [
        { tool_use_id: "toolu_found", content: `Title: ${page_title}\nURL: ${search_URL}\n\n${page_text}`, is_error: false },
      ],
      requests: 5,
    });
  });

  test("For a URL that stands only in Otis's own text, or nowhere, no request is made, and the result is the one sentence `That URL is not in the conversation.`, as an error", async () => {
    const composed_URL = "https://example.test/composed?about=A%20question";
    const in_Otis_own_text: Message_param[] = [
      { role: "user", content: [{ type: "text", text: "A question." }] },
      { role: "assistant", content: `A note of mine: ${page_URL}` },
      { role: "assistant", content: [{ type: "text", text: `I could read ${page_URL}.` }] },
    ];
    const without_the_scheme: Message_param[] = [{ role: "user", content: "Please read example.test/articles/koans" }];
    const results = {
      tool_with_the_URL_in_Otis_own_text: await call_web_fetch(page_URL, in_Otis_own_text),
      tool_with_the_URL_without_its_scheme: await call_web_fetch(page_URL, without_the_scheme),
      tool_with_the_URL_nowhere: await call_web_fetch(page_URL, []),
      web_page_with_the_URL_in_Otis_own_text: await flow_stream("web_page", page_URL, { conversation_so_far: in_Otis_own_text }),
      web_page_with_the_URL_nowhere: await flow_stream("web_page", page_URL, { conversation_so_far: [] }),
    };
    const fetch_requests_before_the_turn = message_requests().length;
    const turn = await run_conversation_turn([
      answer_message({
        stop_reason: "tool_use",
        content: [text_block(`Let me read ${composed_URL}.`), tool_use_of("toolu_composed", "web_fetch", { url: composed_URL })],
      }),
      answer_message(),
    ]);
    expect({
      results,
      fetch_requests_before_the_turn,
      turn: turn.kind,
      composed_in_the_same_response: tool_results_of(sent_message_body(1)),
      turn_requests: message_requests().length,
    }).toEqual({
      results: {
        tool_with_the_URL_in_Otis_own_text: not_in_the_conversation,
        tool_with_the_URL_without_its_scheme: not_in_the_conversation,
        tool_with_the_URL_nowhere: not_in_the_conversation,
        web_page_with_the_URL_in_Otis_own_text: not_in_the_conversation,
        web_page_with_the_URL_nowhere: not_in_the_conversation,
      },
      fetch_requests_before_the_turn: 0,
      turn: "reply_ready",
      composed_in_the_same_response: [
        { tool_use_id: "toolu_composed", content: not_in_the_conversation.text, is_error: true },
      ],
      turn_requests: 2,
    });
  });

  test("The fetch request does not loop on `pause_turn`", async () => {
    queue_answers(answer_message({ stop_reason: "pause_turn", content: [fetch_use_block] }));
    const result = await call_web_fetch(page_URL);
    expect({ result, requests: message_requests().length }).toEqual({
      result: { text: `The page at '${page_URL}' was not fetched.`, is_error: true },
      requests: 1,
    });
  });

  test("The first `web_fetch_tool_result` block of the reply crosses the native tool seam, `interpret_web_fetch_tool_result`", async () => {
    queue_answers(
      answer_fetched(
        fetch_result_block(),
        fetch_result_block({ url: "https://example.test/second", title: "Second", source: text_source("Second page.") }),
      ),
    );
    expect(await call_web_fetch(page_URL)).toEqual({
      text: page_result_text,
      is_error: false,
    });
  });

  test("A text source gives the page's header, a `Title:` line when the page has a title and a `URL:` line, then a blank line and the page text, whole", () => {
    const long_page_text = Array.from({ length: 4_000 }, (_, index) => `Paragraph ${index} of a long page.`).join("\n\n");
    expect({
      with_a_title: interpret_web_fetch_tool_result(fetch_result_block({ source: text_source(long_page_text) })),
      without_a_title: interpret_web_fetch_tool_result(fetch_result_block({ title: null, source: text_source(long_page_text) })),
    }).toEqual({
      with_a_title: { text: `Title: ${page_title}\nURL: ${page_URL}\n\n${long_page_text}`, is_error: false },
      without_a_title: { text: `URL: ${page_URL}\n\n${long_page_text}`, is_error: false },
    });
  });

  test("A text source whose text is empty, or whitespace alone, gives one sentence with the page's URL, `The page at '<URL>' could not be read: its text is empty.`, as an error", () => {
    const empty_page_result = { text: `The page at '${page_URL}' could not be read: its text is empty.`, is_error: true };
    expect({
      empty: interpret_web_fetch_tool_result(fetch_result_block({ source: text_source("") })),
      whitespace_alone: interpret_web_fetch_tool_result(fetch_result_block({ source: text_source(" \n\t\n ") })),
    }).toEqual({ empty: empty_page_result, whitespace_alone: empty_page_result });
  });

  test("A PDF source gives the one sentence `PDF content detected.`, as an error", () => {
    const result = interpret_web_fetch_tool_result(fetch_result_block({ title: "A paper", source: PDF_source(PDF_bytes) }));
    expect({ result, holds_PDF_bytes: JSON.stringify(result).includes(PDF_bytes) }).toStrictEqual({
      result: { text: "PDF content detected.", is_error: true },
      holds_PDF_bytes: false,
    });
  });

  test("A fetch error gives one sentence for its error code, as an error", () => {
    const every_error_code = {
      invalid_tool_input: true,
      url_too_long: true,
      url_not_allowed: true,
      url_not_in_prior_context: true,
      url_not_accessible: true,
      unsupported_content_type: true,
      too_many_requests: true,
      max_uses_exceeded: true,
      unavailable: true,
    } satisfies Record<Web_fetch_error_code, true>;
    const error_codes = Object.keys(every_error_code) as Web_fetch_error_code[];
    const results = error_codes.map((error_code) => interpret_web_fetch_tool_result(fetch_error_block(error_code)));
    const future_code_result = interpret_web_fetch_tool_result(
      fetch_error_block("a_code_from_the_future" as Web_fetch_error_code),
    );
    expect({
      all_errors: [...results, future_code_result].every((result) => result.is_error),
      not_one_sentence: [...results, future_code_result]
        .map((result) => result.text)
        .filter((text) => !/^The page could not be fetched: [^.]+\.$/.test(text.replace(/'[^']*'/g, "''"))),
      distinct_sentences: new Set(results.map((result) => result.text)).size,
      future_code_named: future_code_result.text.includes("'a_code_from_the_future'"),
    }).toEqual({
      all_errors: true,
      not_one_sentence: [],
      distinct_sentences: error_codes.length,
      future_code_named: true,
    });
  });

  test.each([
    [
      "a reply without the block",
      answer_message({ content: [text_block("I could not fetch it.")] }),
      `The page at '${page_URL}' was not fetched.`,
    ],
    [
      "a refused request",
      answer_message({
        stop_reason: "refusal",
        stop_details: {
          type: "refusal",
          category: "cyber",
          explanation: "The request was declined.",
          fallback_credit_token: null,
          fallback_has_prefill_claim: null,
          recommended_model: null,
        },
        content: [],
      }),
      `The page at '${page_URL}' was not fetched: the request was refused.`,
    ],
    ["a failed request", answer_error(500), `The page at '${page_URL}' was not fetched: the request failed.`],
  ])(
    "A reply without the block, a refused request, and a failed request each give one sentence that says the page was not fetched",
    async (situation, answer, sentence) => {
      queue_answers(answer);
      const result = await call_web_fetch(page_URL);
      expect({ situation, result }).toEqual({ situation, result: { text: sentence, is_error: true } });
    },
  );
});
