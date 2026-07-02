import Anthropic from "@anthropic-ai/sdk";

import { otis_testing_model_id } from "./anthropic_models";
import {
  interpret_connection_outcome,
  type Connection_attempt_result,
  type Connection_test_outcome,
} from "./connection_outcome";

const connection_test_model = otis_testing_model_id;

function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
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

export interface Tool_result_payload {
  text: string;
  is_error: boolean;
}

export type Tool_dispatch = (tool_use: Anthropic.ToolUseBlock) => Promise<Tool_result_payload>;

export type Message_creator = (messages: Anthropic.MessageParam[]) => Promise<Anthropic.Message>;

const max_tool_rounds = 10;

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
    // Dispatched one at a time, not in parallel: tools in a round may write the same store (the
    // notebook), and sequential dispatch keeps those writes from racing.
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

function extract_all_text(message: Anthropic.Message): string {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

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
