import "fake-indexeddb/auto";

import { request_otis_reply, run_otis_tool_turn } from "@src/anthropic/anthropic_client_seam";
import {
  auxiliary_model,
  otis_model,
  otis_model_max_tokens,
  otis_reasoning_effort,
  otis_thinking_type,
} from "@src/anthropic/anthropic_models";
import type {
  Cache_control,
  Message_create_params,
  Message_param,
  Text_block_param,
} from "@src/anthropic/anthropic_types";
import { call_model, type Call_model_options } from "@src/anthropic/call_model";
import { record_model_usage } from "@src/anthropic/record_model_usage";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { assemble_otis_prompt, type Otis_prompt_input } from "@src/otis/otis_prompt_assembler";
import { run_otis_turn, type Run_otis_turn_options } from "@src/otis/run_otis_turn";
import { write_cache_enabled, write_cache_TTL, type Cache_TTL } from "@src/storage/technical_config_storage";
import { append_usage_record, read_usage_records, type Usage_record } from "@src/storage/usage_records_store";

import {
  answer_message,
  converse,
  message_of,
  next_conversation_id,
  person_API_key,
  prepare_each_test,
  queue_answers,
  sent_message_body,
  unexpected_dispatch,
  usage_of,
} from "./helpers";

vi.mock("@anthropic-ai/sdk", async (import_original) =>
  (await import("./sdk_transport")).with_test_transport(await import_original<typeof import("@anthropic-ai/sdk")>()),
);

prepare_each_test();

function user_message(text: string): Message_param {
  return { role: "user", content: text };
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

function cache_marker_of(TTL: Cache_TTL): Cache_control {
  return { type: "ephemeral", ttl: TTL };
}

describe("Caching", () => {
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

  test("When caching is enabled, `assemble_otis_prompt` stamps `{ type: \"ephemeral\", ttl: cache_TTL }` on the stable-prefix marker and on the travelling marker", () => {
    const stamped = (["5m", "1h"] as const).map((cache_TTL) => {
      const request = assemble_otis_prompt(prompt_input_of({ cache_enabled: true, cache_TTL }));
      const system_blocks = request.system as Text_block_param[];
      return { stable_prefix_marker: system_blocks[system_blocks.length - 1]?.cache_control, travelling_marker: request.cache_control };
    });
    expect(stamped).toEqual([
      { stable_prefix_marker: cache_marker_of("5m"), travelling_marker: cache_marker_of("5m") },
      { stable_prefix_marker: cache_marker_of("1h"), travelling_marker: cache_marker_of("1h") },
    ]);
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

function plain_request(): Message_create_params {
  return { model: auxiliary_model, max_tokens: 100, messages: [user_message("Say something.")] };
}

function single_call_options(): Call_model_options {
  return { model: auxiliary_model, instruction: "Say something.", max_tokens: 100 };
}

function fail_every_storage_write(): void {
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
}

function usage_record_of(): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "test",
    round: 0,
    model: "a_model",
    message_id: "msg_record",
    usage: usage_of({ input_tokens: 0, output_tokens: 0 }),
  };
}

describe("Token usage tracking", () => {
  test("`record_model_usage` records every response's `usage` block verbatim", async () => {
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
    await record_model_usage(message_of({ usage }), { purpose: "test", round: 0 });
    expect((await read_usage_records()).map((record) => record.usage)).toEqual([usage]);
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

  test("Records are appended without a cap", async () => {
    for (let index = 0; index < 1200; index += 1) {
      await append_usage_record({ ...usage_record_of(), message_id: `msg_${index}` });
    }
    await record_model_usage(message_of({ id: "msg_new" }), { purpose: "test", round: 0 });
    const message_ids = (await read_usage_records()).map((record) => record.message_id);
    expect({ count: message_ids.length, oldest: message_ids[0], newest: message_ids[message_ids.length - 1] }).toEqual({
      count: 1201,
      oldest: "msg_0",
      newest: "msg_new",
    });
  });
});
