import type { Tool_dispatch } from "@src/anthropic/anthropic_client_seam";
import { otis_model, selectable_otis_model_ids, type Online_model_id } from "@src/anthropic/anthropic_models";
import type { Message, Message_param, Stop_reason, Usage } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { find_intent_by_id, type Intent_id } from "@src/otis/otis_prose_layers";
import { create_conversation, read_conversation_by_id } from "@src/storage/conversation_store";

import { sdk_transport, type Scripted_answer, type Wire_request } from "./sdk_transport";

export type { Scripted_answer, Wire_request } from "./sdk_transport";

interface Wire_system_block {
  type: string;
  text: string;
  cache_control?: Record<string, unknown>;
}

interface Wire_tool {
  name: string;
  type?: string;
  input_schema?: Record<string, unknown>;
}

export interface Wire_body {
  model: string;
  max_tokens: number;
  messages: Message_param[];
  system?: Wire_system_block[];
  tools?: Wire_tool[];
  thinking?: Record<string, unknown>;
  cache_control?: Record<string, unknown>;
}

interface Message_parts {
  id?: string;
  content?: unknown[];
  stop_reason?: Stop_reason;
  usage?: Partial<Usage>;
}

interface Converse_parts {
  conversation_id: string;
  user_prompt?: string;
  intent_id?: Intent_id;
  answers?: Scripted_answer[];
  API_key?: string;
}

export const unexpected_dispatch: Tool_dispatch = async () => {
  throw new Error("no tool was expected to be dispatched");
};

const fake_API_key_length = 108;

export function well_formed_API_key(marker: string): string {
  return anthropic_API_key_prefix + marker.padEnd(fake_API_key_length - anthropic_API_key_prefix.length, "x");
}

export const person_API_key = well_formed_API_key("person");

function selectable_model_other_than(...excluded: string[]): Online_model_id {
  const found = selectable_otis_model_ids.find((model_id) => !excluded.includes(model_id));
  if (!found) throw new Error("every selectable model is excluded");
  return found;
}

export const alternative_model = selectable_model_other_than(otis_model);

export function queue_answers(...answers: Scripted_answer[]): void {
  sdk_transport.answers.push(...answers);
}

export function JSON_response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function usage_of(overrides: Partial<Usage> = {}): Usage {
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

export function text_block(text: string): { type: "text"; text: string; citations: null } {
  return { type: "text", text, citations: null };
}

export function message_of(parts: Message_parts = {}): Message {
  return {
    id: parts.id ?? "msg_default",
    container: null,
    content: (parts.content ?? [text_block("A reply.")]) as Message["content"],
    context_management: null,
    diagnostics: null,
    model: otis_model,
    role: "assistant",
    stop_details: null,
    stop_reason: parts.stop_reason ?? "end_turn",
    stop_sequence: null,
    type: "message",
    usage: usage_of(parts.usage),
  };
}

export function answer_message(parts: Message_parts = {}): Scripted_answer {
  return () => JSON_response(message_of(parts));
}

export function message_requests(): Wire_request[] {
  return sdk_transport.requests.filter((request) => new URL(request.url).pathname === "/v1/messages");
}

export function sent_message_body(index = 0): Wire_body {
  const request = message_requests()[index];
  if (!request) throw new Error(`no message request was sent at position ${index}`);
  return request.body as Wire_body;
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

let conversation_counter = 0;

export function next_conversation_id(): string {
  conversation_counter += 1;
  return `conversation_${conversation_counter}`;
}

export async function store_conversation(
  conversation_id: string,
  intent_id: Intent_id = "discuss",
  model = "claude-opus-5",
): Promise<void> {
  await create_conversation({
    conversation_id,
    intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model },
  });
}

export async function converse(parts: Converse_parts): Promise<Conversation_turn_result> {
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
  });
  const registered = registered_conversation_turn(parts.conversation_id);
  if (!registered) throw new Error("the conversation turn was not registered");
  return registered.result;
}

// Each chapter's file calls this once at its top: a clean browser and an empty transport before every test, and no unscripted request after it.
export function prepare_each_test(): void {
  // A page renders through IndexedDB and a machine that runs other work at the same time can be slow, so tests get a generous ceiling. A passing test never waits for it.
  vi.setConfig({ testTimeout: 30_000 });

  beforeEach(async () => {
    localStorage.clear();
    await delete_all_databases();
    sdk_transport.requests.length = 0;
    sdk_transport.answers.length = 0;
    sdk_transport.unscripted_urls.length = 0;
    vi.clearAllMocks();
    vi.stubEnv("DEV", false);
    // Every model response prints a `[usage]` line through `console.log`, which would flood the test output.
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    const unscripted_urls = [...sdk_transport.unscripted_urls];
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    expect(unscripted_urls).toEqual([]);
  });
}
