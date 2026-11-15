import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import type { Text_tool_result, Tool_result_payload } from "@src/anthropic/anthropic_client_seam";
import {
  otis_model,
  otis_model_max_tokens,
  selectable_otis_model_ids,
  type Online_model_id,
} from "@src/anthropic/anthropic_models";
import type {
  Message,
  Message_param,
  Stop_reason,
  Tool_use_block,
  Usage,
  Web_fetch_tool_result_block,
} from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import {
  registered_conversation_turn,
  start_conversation_turn,
  type Conversation_turn_result,
} from "@src/otis/conversation_turn";
import { evaluate_read_otis_manual, evaluate_read_otis_manual_for_locale } from "@src/otis/otis_manual_tool";
import { evaluate_self_flow } from "@src/otis/self_flow_tools";
import { find_intent_by_id } from "@src/otis/otis_prose_layers";
import { create_turn_write_set } from "@src/otis/turn_write_set";
import { fetch_web_page_max_tokens, web_fetch_tool_bundle } from "@src/otis/web_fetch_tool";
import { create_conversation } from "@src/storage/conversation_store";
import { pagemark_colour_ids, pagemark_glyph_ids } from "@src/storage/pagemark_store";
import { write_default_otis_model } from "@src/storage/technical_config_storage";

import otis_manual_file from "../../documentation/Otis_Manual.md?raw";

interface Wire_request {
  url: string;
  headers: Headers;
  body: unknown;
}

type Scripted_answer = () => Response;

// Everything the stubbed SDK transport sees and answers lives here, hoisted so the module mock below can reach it.
const sdk_transport = vi.hoisted(() => ({
  requests: [] as Wire_request[],
  answers: [] as Scripted_answer[],
  unscripted_urls: [] as string[],
}));

// The real SDK stays in place, so URLs, headers, bodies and error classes are the SDK's own. Only the transport is replaced, and retries are off, so every request the code makes shows once.
vi.mock("@anthropic-ai/sdk", async (import_original) => {
  const original = await import_original<typeof import("@anthropic-ai/sdk")>();
  const { as_streamed_answer } = await import("../platform/model_providers/sdk_transport");
  const Original_client = original.default;
  async function test_fetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    sdk_transport.requests.push({ url, headers: new Headers(init?.headers), body });
    const answer = sdk_transport.answers.shift();
    if (!answer) {
      sdk_transport.unscripted_urls.push(url);
      throw new Error(`no scripted answer for ${url}`);
    }
    return body?.stream === true ? as_streamed_answer(answer()) : answer();
  }
  class Client_with_test_transport extends Original_client {
    constructor(options?: ConstructorParameters<typeof Original_client>[0]) {
      super({ ...options, maxRetries: 0, fetch: test_fetch });
    }
  }
  return { ...original, default: Client_with_test_transport };
});

interface Wire_body {
  model: string;
  max_tokens: number;
  messages: Message_param[];
  tools?: { name: string; type?: string }[];
}

// A turn runs through IndexedDB and a machine that runs other work at the same time can be slow, so tests get a generous ceiling. A passing test never waits for it.
vi.setConfig({ testTimeout: 30_000 });

const fake_API_key_length = 108;
const turn_API_key =
  anthropic_API_key_prefix + "turn".padEnd(fake_API_key_length - anthropic_API_key_prefix.length, "x");
// The model the conversation of a test runs on when the test hands one in beside the API key: not the default `otis_model`, which the app's selection stands on while no test writes it, so a request that reads the selection shows.
const alternative_model: Online_model_id =
  selectable_otis_model_ids.find((model_id) => model_id !== otis_model) ?? otis_model;

const page_URL = "https://example.test/articles/koans";

// The conversation so far of a fetch whose URL the person wrote, so the URL guard lets the fetch go ahead.
const conversation_with_the_URL: Message_param[] = [
  { role: "user", content: [{ type: "text", text: `Please read ${page_URL}` }] },
];
const not_in_the_conversation: Text_tool_result = { text: "That URL is not in the conversation.", is_error: true };

const scripted_usage: Usage = {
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

function text_block(text: string): { type: "text"; text: string; citations: null } {
  return { type: "text", text, citations: null };
}

// A reply of the model: one text block and end_turn, unless a test scripts other content or another stop reason.
function answer_message(parts: { content?: unknown[]; stop_reason?: Stop_reason } = {}): Scripted_answer {
  const message: Message = {
    id: "msg_scripted",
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
    usage: scripted_usage,
  };
  return () => new Response(JSON.stringify(message), { status: 200, headers: { "content-type": "application/json" } });
}

function queue_answers(...answers: Scripted_answer[]): void {
  sdk_transport.answers.push(...answers);
}

function message_requests(): Wire_request[] {
  return sdk_transport.requests.filter((request) => new URL(request.url).pathname === "/v1/messages");
}

function sent_message_body(index = 0): Wire_body {
  const request = message_requests()[index];
  if (!request) throw new Error(`no message request was sent at position ${index}`);
  return request.body as Wire_body;
}

function fetch_result_block(): Web_fetch_tool_result_block {
  return {
    type: "web_fetch_tool_result",
    tool_use_id: "srvtoolu_fetch",
    content: {
      type: "web_fetch_result",
      url: page_URL,
      retrieved_at: "2026-10-16T12:00:00Z",
      content: {
        type: "document",
        title: "On koans",
        citations: null,
        source: { type: "text", media_type: "text/plain", data: "A koan is a question to sit with." },
      },
    },
  };
}

const fetch_use_block = { type: "server_tool_use", id: "srvtoolu_fetch", name: "web_fetch", input: { url: page_URL } };

// The reply of a fetch request that ran its fetch: the server's call, its results, and the one word the request asks for.
function answer_fetched(...result_blocks: Web_fetch_tool_result_block[]): Scripted_answer {
  return answer_message({ content: [fetch_use_block, ...result_blocks, text_block("fetched")] });
}

function tool_use_of(id: string, name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id, name, input };
}

// The custom web_fetch, called as the tool loop calls it, with the conversation so far: the person wrote the page's URL, unless a test hands in another conversation.
function call_web_fetch(
  url: string,
  conversation_so_far: readonly Message_param[] = conversation_with_the_URL,
): Promise<Tool_result_payload> {
  const { dispatch } = web_fetch_tool_bundle(turn_API_key, alternative_model);
  return dispatch(tool_use_of("toolu_fetch", "web_fetch", { url }), conversation_so_far);
}

// self_flow, called as the tool loop calls it: its web_page kind is the other way into fetch_web_page.
function self_flow(
  kind: string,
  key: string | null,
  parts: { conversation_so_far: readonly Message_param[] },
): Promise<Text_tool_result> {
  return evaluate_self_flow(
    tool_use_of("toolu_flow", "self_flow", { kind, key }),
    "conversation_active",
    create_turn_write_set(),
    turn_API_key,
    alternative_model,
    parts.conversation_so_far,
  );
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

let conversation_counter = 0;

async function run_conversation_turn(answers: Scripted_answer[]): Promise<Conversation_turn_result> {
  conversation_counter += 1;
  const conversation_id = `conversation_${conversation_counter}`;
  await create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  const intent = find_intent_by_id("discuss");
  if (!intent) throw new Error("no intent with the id discuss");
  queue_answers(...answers);
  start_conversation_turn({ api_key: turn_API_key, conversation_id, intent, user_prompt: "A question." });
  const registered = registered_conversation_turn(conversation_id);
  if (!registered) throw new Error("the conversation turn was not registered");
  return registered.result;
}

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  localStorage.clear();
  sdk_transport.requests.length = 0;
  sdk_transport.answers.length = 0;
  sdk_transport.unscripted_urls.length = 0;
  // The development flag would hold every reply back before it is stored.
  vi.stubEnv("DEV", false);
  // Every model response prints a `[usage]` line through `console.log`, which would flood the test output.
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

// A request no test scripted is one the code should not have made: a paid request the person never sees.
afterEach(() => {
  const unscripted_urls = [...sdk_transport.unscripted_urls];
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  expect(unscripted_urls).toEqual([]);
});

describe("Flow streaming — a tools concern", () => {
  test("The dispatch of the custom `web_fetch` calls `fetch_web_page`, which makes one `call_model` request with the turn's API key, the fetch request: on the model of the conversation, handed in beside the API key, not on the default's, with the native `web_fetch` as its one tool, a text that asks for the page and holds the URL on a line of its own, and its own output cap, `fetch_web_page_max_tokens`", async () => {
    // The selection stands on the default and the conversation holds another model, so a request that reads the selection shows.
    write_default_otis_model(otis_model);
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
      web_page_with_the_URL_in_Otis_own_text: await self_flow("web_page", page_URL, { conversation_so_far: in_Otis_own_text }),
      web_page_with_the_URL_nowhere: await self_flow("web_page", page_URL, { conversation_so_far: [] }),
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
});

describe("The manual", () => {
  test("The text Otis reads has two chapters more, after the file's own. The first holds the names of the pagemark glyphs, written from `pagemark_glyph_ids`, and the number of their colours. The second holds the address the app was loaded from, read from the browser when Otis reads the manual. The calm tools and the flow stream take the manual with both chapters as well", async () => {
    window.history.replaceState(null, "", "/Otis_Dio/?page=3#top");
    try {
      const file_text = otis_manual_file.trimEnd();
      const text_Otis_reads = evaluate_read_otis_manual().text;
      const text_of_the_tool_in_German = evaluate_read_otis_manual_for_locale("deutsch").text;
      const flow = await self_flow("manual", null, { conversation_so_far: [] });

      expect({
        the_file_comes_first: text_Otis_reads.startsWith(`${file_text}\n\n`),
        lines_after_the_file: text_Otis_reads.slice(file_text.length).trim().split("\n"),
        the_tool_in_English_returns_that_text: evaluate_read_otis_manual_for_locale("english").text === text_Otis_reads,
        the_label_table_follows_the_chapters: text_of_the_tool_in_German.startsWith(`${text_Otis_reads.trimEnd()}\n\n`),
        the_flow_stream_takes_that_text: flow.text.startsWith(`${text_Otis_reads.trimEnd()}\n\n`),
      }).toEqual({
        the_file_comes_first: true,
        lines_after_the_file: [
          "## Pagemark glyphs",
          "",
          "The interface shows each glyph as a picture only. The names below are for talking about the glyphs:",
          "",
          ...pagemark_glyph_ids.map((glyph_id) => `- ${glyph_id}`),
          "",
          `Each glyph comes in ${pagemark_colour_ids.length} colours.`,
          "",
          "## This installation",
          "",
          "This Otis was loaded from:",
          "",
          `${window.location.origin}/Otis_Dio/`,
          "",
          "The app reads this address from the browser at the moment the manual is read. The rest of the manual is the text the app was built with.",
        ],
        the_tool_in_English_returns_that_text: true,
        the_label_table_follows_the_chapters: true,
        the_flow_stream_takes_that_text: true,
      });
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });
});
