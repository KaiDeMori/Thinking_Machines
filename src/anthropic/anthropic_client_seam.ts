import Anthropic from "@anthropic-ai/sdk";

import { otis_testing_model_id } from "./anthropic_models";
import {
  interpret_connection_outcome,
  type Connection_attempt_result,
  type Connection_test_outcome,
} from "./connection_outcome";

// The thin internal seam around the Anthropic SDK (see planning/model_providers.md —
// "a thin internal seam around the call ... for testability", Anthropic-native, not a
// provider abstraction). It does two things: confirm a key reaches Anthropic, and execute
// an assembled Otis turn. Building the request is pure and lives elsewhere (src/otis/);
// this seam only performs the network call and reduces the result to a plain outcome.

// The cheap, fast model used purely to validate the key — exactly the spike's test call.
// Otis proper runs on the primary model; the testing model is for cheap checks and eval
// iteration (see anthropic_models.ts).
const connection_test_model = otis_testing_model_id;

function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
    // The page is a static browser client. This opts the SDK into browser-origin calls and
    // sends the anthropic-dangerous-direct-browser-access header — verified to work and
    // accepted for this bring-your-own-key app (see planning/model_providers.md).
    dangerouslyAllowBrowser: true,
  });
}

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  const attempt = await attempt_connection_test(create_anthropic_client(api_key));
  return interpret_connection_outcome(attempt);
}

// The outcome of one assembled Otis turn, reduced to what the page renders.
export type Otis_reply_outcome =
  | { status: "reply_ready"; reply_text: string }
  | { status: "request_failed"; detail: string };

// The neutral stand-in a caller shows when a turn comes back with no text at all and it has no
// better, context-specific line. Not expected in normal use — Otis all but always replies in
// prose — so it exists only so an unexpected empty reply never renders blank. English-only, like
// the rest of the seam; a user-facing edge string (see planning/internationalisation.md, Open).
export const otis_no_text_reply_notice = "(Otis's reply contained no text.)";

export async function request_otis_reply(
  api_key: string,
  request: Anthropic.MessageCreateParamsNonStreaming,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  try {
    const message = await anthropic_client.messages.create(request);
    return { status: "reply_ready", reply_text: extract_all_text(message) };
  } catch (caught_error) {
    return { status: "request_failed", detail: describe_request_failure(caught_error) };
  }
}

// A single result handed back to the model for one tool_use: a plain-language string (what
// happened, and what to do about it) plus the tool-result is_error flag — the native Anthropic
// convention the model is trained to read, never a bare bool/enum (see planning/otis_notebook.md).
export interface Tool_result_payload {
  text: string;
  is_error: boolean;
}

// Runs one tool the model asked for and reports the result. Tool-agnostic on purpose: the seam
// knows nothing about the notebook — the caller injects what each tool actually does.
export type Tool_dispatch = (tool_use: Anthropic.ToolUseBlock) => Promise<Tool_result_payload>;

// One create call in the loop, abstracted so the orchestration below can be driven by a scripted
// creator in tests without touching the network.
export type Message_creator = (messages: Anthropic.MessageParam[]) => Promise<Anthropic.Message>;

// The most tool rounds one turn may take before we stop re-calling — a runaway/cost guard, not a
// limit any honest turn should reach.
const max_tool_rounds = 10;

// The agentic loop, pure over its create call: keep exchanging with the model until it stops
// asking for tools, running each requested tool and handing back the result string + is_error.
// The model's intermediate turns (its narration + tool_use, our tool_results) stay in context but
// never surface — only the final, tool-free text is returned. Tool calls within a round run
// sequentially, so writes to the same store never race.
export async function drive_tool_loop(
  create_message: Message_creator,
  initial_messages: Anthropic.MessageParam[],
  dispatch: Tool_dispatch,
): Promise<Otis_reply_outcome> {
  const messages: Anthropic.MessageParam[] = [...initial_messages];
  for (let round = 0; round < max_tool_rounds; round += 1) {
    const message = await create_message(messages);
    if (message.stop_reason !== "tool_use") {
      return { status: "reply_ready", reply_text: extract_all_text(message) };
    }
    const tool_results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of message.content) {
      if (block.type !== "tool_use") continue;
      const result = await dispatch(block);
      tool_results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: result.text,
        is_error: result.is_error,
      });
    }
    messages.push(
      { role: "assistant", content: message.content },
      { role: "user", content: tool_results },
    );
  }
  return {
    status: "request_failed",
    detail: `Otis kept using tools past ${max_tool_rounds} rounds without finishing the turn.`,
  };
}

// Executes an assembled Otis turn that may use tools, driving the loop against the live SDK and
// reducing any failure to the same plain outcome the single-shot turn uses.
export async function run_otis_tool_turn(
  api_key: string,
  request: Anthropic.MessageCreateParamsNonStreaming,
  dispatch: Tool_dispatch,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  try {
    return await drive_tool_loop(
      (messages) => anthropic_client.messages.create({ ...request, messages }),
      request.messages,
      dispatch,
    );
  } catch (caught_error) {
    return { status: "request_failed", detail: describe_request_failure(caught_error) };
  }
}

// Lists the models the given key can actually reach, straight from the Anthropic Models
// API. Returns context windows and capabilities per model; pricing is not part of this
// endpoint. Used by the dev-console helper to settle "which models do we have" against the
// live account rather than a hand-maintained snapshot (see anthropic_models.ts).
export async function fetch_available_models(
  api_key: string,
): Promise<Anthropic.ModelInfo[]> {
  const anthropic_client = create_anthropic_client(api_key);
  const models: Anthropic.ModelInfo[] = [];
  for await (const model of anthropic_client.models.list()) {
    models.push(model);
  }
  return models;
}

// The model's own words for this turn, joined across text blocks and trimmed — "" when the final
// message carried no text at all. A turn can legitimately end with only tool calls (most often
// Otis closing the meeting via end_meeting), so the seam stays honest about the empty case and
// each caller supplies its own stand-in, since only the caller knows the context (the onboarding
// hand-off vs a Topic reply). See otis_no_text_reply_notice for the neutral default.
function extract_all_text(message: Anthropic.Message): string {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

// Reuses the connection interpreter so a Otis turn and the key test agree on what a failure
// means (the 401-key-rejected and missing-status CORS distinctions from the spike).
function describe_request_failure(caught_error: unknown): string {
  const interpreted = interpret_connection_outcome(describe_caught_error(caught_error));
  if (interpreted.status === "invalid_api_key") {
    return "Anthropic rejected the stored API key (HTTP 401). Re-check it on the configuration page.";
  }
  if (interpreted.status === "request_failed") {
    return interpreted.detail;
  }
  return "Unexpected failure.";
}

async function attempt_connection_test(
  anthropic_client: Anthropic,
): Promise<Connection_attempt_result> {
  try {
    const message = await anthropic_client.messages.create({
      model: connection_test_model,
      max_tokens: 16,
      messages: [{ role: "user", content: "Reply with one word: hello" }],
    });
    return { kind: "succeeded", reply_text: extract_first_text_block(message) };
  } catch (caught_error) {
    return describe_caught_error(caught_error);
  }
}

function extract_first_text_block(message: Anthropic.Message): string | null {
  const first_block = message.content[0];
  return first_block && first_block.type === "text" ? first_block.text : null;
}

function describe_caught_error(caught_error: unknown): Connection_attempt_result {
  // SDK errors carry an HTTP status for responses that reached Anthropic; connection
  // errors (network / CORS) leave it undefined, which we normalize to null.
  if (caught_error instanceof Anthropic.APIError) {
    return {
      kind: "failed",
      http_status: caught_error.status ?? null,
      detail: caught_error.message,
    };
  }
  return {
    kind: "failed",
    http_status: null,
    detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
  };
}
