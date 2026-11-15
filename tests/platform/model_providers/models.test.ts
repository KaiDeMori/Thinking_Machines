import "fake-indexeddb/auto";

import {
  otis_model,
  otis_model_max_tokens,
  otis_thinking_display,
  stored_only_otis_model_ids,
  type Online_model_id,
} from "@src/anthropic/anthropic_models";
import { build_call_model_request, call_model, type Call_model_options } from "@src/anthropic/call_model";
import { run_ruse_generator_flow } from "@src/otis/ruse_generator_flow";
import { write_default_otis_model } from "@src/storage/technical_config_storage";

import {
  alternative_model,
  converse,
  message_of,
  next_conversation_id,
  person_API_key,
  prepare_each_test,
  sent_message_body,
  store_conversation,
  text_block,
} from "./helpers";

vi.mock("@anthropic-ai/sdk", async (import_original) =>
  (await import("./sdk_transport")).with_test_transport(await import_original<typeof import("@anthropic-ai/sdk")>()),
);

prepare_each_test();

const audit_input_verdict = { entirely_true: true, reason: "Every claim checks out." };
const manipulation = { faulty_statement: "A subtly altered statement.", altered_fact: "The altered fact." };
const audit_delta_verdict = {
  fact_differs_only: true,
  faulty_statement_is_false: true,
  no_secondary_inconsistencies: true,
  notes: "Clean.",
};

async function run_ruse_flow_recording(model: Online_model_id): Promise<Call_model_options[]> {
  const options_seen: Call_model_options[] = [];
  const results = [audit_input_verdict, manipulation, audit_delta_verdict];
  const call = vi.fn<typeof call_model>(async (...call_arguments) => {
    const [, options] = call_arguments;
    const step_index = options_seen.length;
    options_seen.push(options);
    const result = results[step_index] ?? {};
    return { status: "message_ready", message: message_of({ content: [text_block(JSON.stringify(result))] }) };
  });
  await run_ruse_generator_flow(person_API_key, model, "A statement.", call);
  return options_seen;
}

describe("Models", () => {
  // The call site is part of the compared value, so that a failure names the site that broke.
  test.each([
    [
      "the conversation turn",
      async () => {
        const conversation_id = next_conversation_id();
        await store_conversation(conversation_id, "discuss", alternative_model);
        await converse({ conversation_id });
        return [sent_message_body()];
      },
    ],
    [
      "a `ruse_generator` step",
      async () => (await run_ruse_flow_recording(alternative_model)).map(build_call_model_request),
    ],
  ])(
    "Every call on the model of the conversation (the conversation turn, each `ruse_generator` step) runs on the model the conversation holds, not on the default's model, thinks adaptively with `display` stamped explicitly via `otis_thinking_display`, and has `otis_model_max_tokens` as its one output cap",
    async (call_site, send_requests) => {
      // The selection stands on the default and the conversation holds another model, so a call that reads the selection shows.
      write_default_otis_model(otis_model);
      const requests = await send_requests();
      expect({ call_site, requests_seen: requests.length > 0 }).toEqual({ call_site, requests_seen: true });
      expect({ call_site, requests }).toMatchObject({
        call_site,
        requests: requests.map(() => ({
          model: alternative_model,
          max_tokens: otis_model_max_tokens,
          thinking: { type: "adaptive", display: otis_thinking_display },
        })),
      });
    },
  );

  test("A conversation with a stored-only model runs on that model, not on the stored default", async () => {
    const [stored_only_model] = stored_only_otis_model_ids;
    if (stored_only_model === undefined) throw new Error("no stored-only model to test with");
    // The stored default differs from the conversation's model.
    write_default_otis_model(otis_model);
    const conversation_id = next_conversation_id();
    await store_conversation(conversation_id, "discuss", stored_only_model);
    await converse({ conversation_id });
    expect(sent_message_body().model).toBe(stored_only_model);
  });
});
