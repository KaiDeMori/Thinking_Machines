import Anthropic from "@anthropic-ai/sdk";

import { otis_testing_model_id } from "./anthropic_models";
import {
  interpret_connection_outcome,
  type Connection_attempt_result,
  type Connection_test_outcome,
} from "./connection_outcome";

// The thin internal seam around the Anthropic SDK: it performs the network call and reduces the
// result to a plain outcome. Building the request is pure and lives in src/otis/.

const connection_test_model = otis_testing_model_id;

function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
    // A static browser client with a bring-your-own key, so browser-origin calls are opted into
    // deliberately.
    dangerouslyAllowBrowser: true,
  });
}

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  const attempt = await attempt_connection_test(create_anthropic_client(api_key));
  return interpret_connection_outcome(attempt);
}

export type Otis_reply_outcome =
  | { status: "reply_ready"; reply_text: string }
  | { status: "request_failed"; detail: string };

// The neutral stand-in for a turn that comes back with no text and no better context-specific line.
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

// The result of one tool_use: a plain-language string plus the is_error flag — the native Anthropic
// convention the model reads, never a bare bool/enum.
export interface Tool_result_payload {
  text: string;
  is_error: boolean;
}

// Tool-agnostic on purpose: the seam knows nothing about the notebook — the caller injects what
// each tool does.
export type Tool_dispatch = (tool_use: Anthropic.ToolUseBlock) => Promise<Tool_result_payload>;

// Abstracted so the loop can be driven by a scripted creator in tests without touching the network.
export type Message_creator = (messages: Anthropic.MessageParam[]) => Promise<Anthropic.Message>;

// A runaway/cost guard, not a limit any honest turn should reach.
const max_tool_rounds = 10;

// The agentic loop, pure over its create call. The model's intermediate turns stay in context but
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

// Lists the models the given key can actually reach, straight from the live account rather than a
// hand-maintained snapshot. Used by the dev-console helper.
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

// Empty string when the turn ended with only tool calls — a legitimate case (most often Otis
// closing the meeting), so each caller supplies its own context-appropriate stand-in.
function extract_all_text(message: Anthropic.Message): string {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

// Reuses the connection interpreter so a Otis turn and the key test agree on what a failure means.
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
  // A request that reached Anthropic carries an HTTP status; network/CORS errors leave it
  // undefined, normalized to null.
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
