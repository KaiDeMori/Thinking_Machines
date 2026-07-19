import Anthropic from "@anthropic-ai/sdk";

import { missing_configured_model_ids, remember_anthropic_models } from "./anthropic_models";
import {
  interpret_connection_failure,
  type Connection_failure,
  type Connection_test_outcome,
} from "./connection_outcome";

export function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
    dangerouslyAllowBrowser: true,
  });
}

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  let models: Anthropic.ModelInfo[];
  try {
    models = await fetch_available_models(api_key);
  } catch (caught_error) {
    return interpret_connection_failure(describe_caught_error(caught_error));
  }
  remember_anthropic_models(models);
  const missing_model_ids = missing_configured_model_ids(models.map((model) => model.id));
  if (missing_model_ids.length > 0) {
    return { status: "models_missing", missing_model_ids };
  }
  return { status: "connection_ok" };
}

// On the error arm, `status` is the tool-specific resolved state — opaque here; the tool's renderer
// interprets it — and `detail` carries a reason where one exists. A plain tool sets only `detail`.
export type Tool_entry_result =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status?: string; detail?: string };

export interface Tool_call_entry {
  tool_name: string;
  call_input: unknown;
  result: Tool_entry_result;
}

export type Otis_reply_outcome =
  | { status: "reply_ready"; reply_text: string; entries: Tool_call_entry[] }
  | { status: "request_failed"; detail: string };

export const otis_no_text_reply_notice = "(Otis's reply contained no text.)";

export async function request_otis_reply(
  api_key: string,
  request: Anthropic.MessageCreateParamsNonStreaming,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  try {
    const message = await anthropic_client.messages.create(request);
    return { status: "reply_ready", reply_text: extract_all_text(message), entries: [] };
  } catch (caught_error) {
    return { status: "request_failed", detail: describe_request_failure(caught_error) };
  }
}

// A dispatch either returns transient text (plain tools) or declares a persistent entry, from
// which the loop derives the live text and error flag — the two can never disagree by construction.
export interface Text_tool_result {
  text: string;
  is_error: boolean;
}

export type Tool_result_payload = Text_tool_result | { entry: Tool_entry_result };

export type Tool_dispatch = (tool_use: Anthropic.ToolUseBlock) => Promise<Tool_result_payload>;

export type Render_tool_entry = (entry: Tool_call_entry) => string;

const no_renderer_injected: Render_tool_entry = (entry) => {
  throw new Error(`A dispatch declared a tool entry for '${entry.tool_name}' but no renderer was injected.`);
};

export type Message_creator = (messages: Anthropic.MessageParam[]) => Promise<Anthropic.Message>;

const max_tool_rounds = 10;

export async function drive_tool_loop(
  create_message: Message_creator,
  initial_messages: Anthropic.MessageParam[],
  dispatch: Tool_dispatch,
  render_entry: Render_tool_entry = no_renderer_injected,
): Promise<Otis_reply_outcome> {
  const messages: Anthropic.MessageParam[] = [...initial_messages];
  const entries: Tool_call_entry[] = [];
  for (let round = 0; round < max_tool_rounds; round += 1) {
    const message = await create_message(messages);
    // A native tool (e.g. web_search) can run long enough that Anthropic pauses the turn
    // server-side. Resuming is a re-call with the assistant content re-appended and no new
    // user message — the same shape the model already used to carry on.
    if (message.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: message.content });
      continue;
    }
    if (message.stop_reason !== "tool_use") {
      return { status: "reply_ready", reply_text: extract_all_text(message), entries };
    }
    const tool_results: Anthropic.ToolResultBlockParam[] = [];
    // Dispatched one at a time, not in parallel: tools in a round may write the same store (the
    // notebook), and sequential dispatch keeps those writes from racing.
    for (const block of message.content) {
      if (block.type !== "tool_use") continue;
      const result = await dispatch(block);
      let text: string;
      let is_error: boolean;
      if ("entry" in result) {
        const entry: Tool_call_entry = { tool_name: block.name, call_input: block.input, result: result.entry };
        entries.push(entry);
        // The live tool_result and the stored entry's replay must be the same words; deriving
        // the text through the injected renderer leaves no second source to drift.
        text = render_entry(entry);
        is_error = result.entry.outcome === "error";
      } else {
        text = result.text;
        is_error = result.is_error;
      }
      tool_results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: text,
        is_error,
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
  render_entry: Render_tool_entry = no_renderer_injected,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  try {
    return await drive_tool_loop(
      (messages) => anthropic_client.messages.create({ ...request, messages }),
      request.messages,
      dispatch,
      render_entry,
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

export function describe_request_failure(caught_error: unknown): string {
  const interpreted = interpret_connection_failure(describe_caught_error(caught_error));
  if (interpreted.status === "invalid_api_key") {
    return "Anthropic rejected the stored API key (HTTP 401). Re-check it on the configuration page.";
  }
  return interpreted.detail;
}

function describe_caught_error(caught_error: unknown): Connection_failure {
  if (caught_error instanceof Anthropic.APIError) {
    return { http_status: caught_error.status ?? null, detail: caught_error.message };
  }
  return {
    http_status: null,
    detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
  };
}
