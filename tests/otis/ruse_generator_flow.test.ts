import { describe, it, expect } from "vitest";

import type { Message } from "@src/anthropic/anthropic_types";
import { run_ruse_generator_flow } from "@src/otis/ruse_generator_flow";
import type { Call_model_options, Call_model_outcome } from "@src/anthropic/call_model";

function text_message(json_value: unknown, extra_blocks: unknown[] = []): Message {
  return {
    content: [...extra_blocks, { type: "text", text: JSON.stringify(json_value) }],
  } as unknown as Message;
}

function malformed_message(): Message {
  return { content: [{ type: "text", text: "not valid json" }] } as unknown as Message;
}

const request_failed: Call_model_outcome = { status: "request_failed", detail: "network down" };
const refused: Call_model_outcome = { status: "refused" };

const search_block = {
  type: "web_search_tool_result",
  tool_use_id: "s1",
  content: [
    {
      type: "web_search_result",
      title: "Source A",
      url: "https://a.example",
      encrypted_content: "x",
      page_age: null,
    },
    {
      type: "web_search_result",
      title: "Source A (duplicate)",
      url: "https://a.example",
      encrypted_content: "x",
      page_age: null,
    },
  ],
};

const fetch_block = {
  type: "web_fetch_tool_result",
  tool_use_id: "f1",
  content: {
    type: "web_fetch_result",
    url: "https://b.example",
    retrieved_at: null,
    content: {
      type: "document",
      title: "Source B",
      source: { type: "text", media_type: "text/plain", data: "" },
      citations: null,
    },
  },
};

const audit_input_ok = text_message({ entirely_true: true, reason: "checks out" }, [
  search_block,
  fetch_block,
]);
const manipulate_ok = text_message({
  faulty_statement: "The tide comes in at 3pm.",
  altered_fact: "the time the tide comes in",
});
const audit_delta_ok = text_message({
  fact_differs_only: true,
  faulty_statement_is_false: true,
  no_secondary_inconsistencies: true,
  notes: "clean delta",
});

function scripted_call_model(outcomes: Call_model_outcome[]) {
  const seen_options: Call_model_options[] = [];
  const seen_api_keys: string[] = [];
  const call = async (api_key: string, options: Call_model_options): Promise<Call_model_outcome> => {
    seen_api_keys.push(api_key);
    seen_options.push(options);
    const outcome = outcomes[Math.min(seen_options.length - 1, outcomes.length - 1)];
    return outcome;
  };
  return { call, seen_options, seen_api_keys };
}

describe("run_ruse_generator_flow", () => {
  it("returns a Ruse_record with deduped sources on full success", async () => {
    const { call, seen_options, seen_api_keys } = scripted_call_model([
      { status: "message_ready", message: audit_input_ok },
      { status: "message_ready", message: manipulate_ok },
      { status: "message_ready", message: audit_delta_ok },
    ]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome).toEqual({
      status: "ok",
      record: {
        faulty_statement: "The tide comes in at 3pm.",
        altered_fact: "the time the tide comes in",
        sources: [
          { title: "Source A", url: "https://a.example" },
          { title: "Source B", url: "https://b.example" },
        ],
      },
    });
    expect(seen_options).toHaveLength(3);
    expect(seen_api_keys).toEqual(["api-key", "api-key", "api-key"]);
    expect(seen_options.map((options) => options.thinking)).toEqual(["adaptive", "adaptive", "adaptive"]);
  });

  it("fails immediately, without retrying or calling manipulate, when audit_input finds the statement untrue", async () => {
    const { call, seen_options } = scripted_call_model([
      { status: "message_ready", message: text_message({ entirely_true: false, reason: "wrong time" }) },
    ]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome).toEqual({
      status: "input_statement_faulty",
      reason: "wrong time",
    });
    expect(seen_options).toHaveLength(1);
  });

  it("fails immediately, without retrying, when audit_delta rejects the alteration", async () => {
    const { call, seen_options } = scripted_call_model([
      { status: "message_ready", message: audit_input_ok },
      { status: "message_ready", message: manipulate_ok },
      {
        status: "message_ready",
        message: text_message({
          fact_differs_only: false,
          faulty_statement_is_false: true,
          no_secondary_inconsistencies: true,
          notes: "a second detail changed too",
        }),
      },
    ]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome).toEqual({ status: "audit_delta_failed", reason: "a second detail changed too" });
    expect(seen_options).toHaveLength(3);
  });

  it("retries a transient failure and succeeds once a later attempt is well-formed", async () => {
    const { call, seen_options } = scripted_call_model([
      { status: "message_ready", message: malformed_message() },
      request_failed,
      { status: "message_ready", message: audit_input_ok },
      { status: "message_ready", message: manipulate_ok },
      { status: "message_ready", message: audit_delta_ok },
    ]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome.status).toBe("ok");
    expect(seen_options).toHaveLength(5);
  });

  it("fails with the last reason once a step exhausts its bounded retries", async () => {
    const { call, seen_options } = scripted_call_model([
      request_failed,
      request_failed,
      request_failed,
    ]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome).toEqual({ status: "retries_exhausted" });
    expect(seen_options).toHaveLength(3);
  });

  it("resolves a refusal in one attempt, without retrying", async () => {
    const { call, seen_options } = scripted_call_model([refused]);

    const outcome = await run_ruse_generator_flow("api-key", "The tide comes in at noon.", call);

    expect(outcome).toEqual({ status: "refused" });
    expect(seen_options).toHaveLength(1);
  });
});
