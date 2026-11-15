import {
  create_anthropic_client,
  describe_request_failure,
  stream_final_message,
} from "./anthropic_client_seam";
import { remove_confirmed_invalid_API_key } from "./confirmed_invalid_API_key";
import {
  online_native_tools,
  otis_thinking_config,
  web_fetch_native_tool,
  type Auxiliary_model_id,
  type Online_model_id,
  type Otis_reasoning_effort,
  type Otis_thinking_type,
} from "./anthropic_models";
import type {
  Json_output_format,
  Message,
  Message_create_params,
  Named_tool_union,
  Output_config,
  Refusal_stop_details,
  Text_block,
  Tool,
} from "./anthropic_types";
import { classify_model_response } from "./model_response_outcome";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { log_model_error, log_model_request, log_model_response } from "../diagnostics/file_log";
import { log_web_tool_hits } from "./log_web_tool_hits";
import { record_model_usage, type Usage_context } from "./record_model_usage";

const call_model_log = create_logger("call-model");

export interface Call_model_shared_options {
  instruction: string;
  context?: string;
  system?: string;
  max_tokens: number;
  tools?: Tool[];
  output_format?: Json_output_format;
}

export type Call_model_options = Call_model_shared_options &
  (
    | {
        model: Online_model_id;
        // true carries online_native_tools, the native web_search and web_fetch; "web_fetch" carries the native web_fetch alone, as the fetch request of the custom web_fetch does (web_fetch_tool.ts).
        online?: boolean | "web_fetch";
        effort?: Otis_reasoning_effort;
        thinking?: Otis_thinking_type;
      }
    | { model: Auxiliary_model_id; online?: false; effort?: never; thinking?: never }
  );

function online_tools_of(online: Call_model_options["online"]): Named_tool_union[] {
  if (online === "web_fetch") return [web_fetch_native_tool];
  return online ? online_native_tools : [];
}

export function build_call_model_request(
  options: Call_model_options,
): Message_create_params {
  const user_content = options.context
    ? `${options.instruction}\n\n${options.context}`
    : options.instruction;
  const request: Message_create_params = {
    model: options.model,
    max_tokens: options.max_tokens,
    messages: [{ role: "user", content: user_content }],
  };
  if (options.system) request.system = options.system;
  const tools = [...online_tools_of(options.online), ...(options.tools ?? [])];
  if (tools.length > 0) request.tools = tools;
  const output_config: Output_config = {};
  if (options.effort) output_config.effort = options.effort;
  if (options.output_format) output_config.format = options.output_format;
  if (Object.keys(output_config).length > 0) request.output_config = output_config;
  if (options.thinking) request.thinking = otis_thinking_config(options.thinking);
  return request;
}

export type Call_model_outcome =
  | { status: "message_ready"; message: Message }
  | { status: "refused"; category?: NonNullable<Refusal_stop_details["category"]>; explanation?: string }
  | { status: "request_failed"; detail: string };

// Single request/response, deliberately not looping on stop_reason: "pause_turn" — that resume behavior belongs to drive_tool_loop's multi-round tool_use pattern. A caller that gets back a non-final stop_reason treats it as its own transient failure and retries with a fresh call.
export async function call_model(
  api_key: string,
  options: Call_model_options,
  usage_context?: Usage_context,
): Promise<Call_model_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  const request = build_call_model_request(options);
  log_model_request({ round: 0, request });
  try {
    const message = await stream_final_message(anthropic_client, request);
    log_model_response({ round: 0, message });
    await record_model_usage(message, { purpose: "call_model", ...usage_context, round: 0 });
    log_web_tool_hits(message);
    call_model_log.log(
      `call_model — ${options.model}${options.online ? " (online)" : ""} stop_reason=${message.stop_reason}`,
    );
    // A refusal is a deterministic decline, not a transient fault — surfaced as its own outcome so callers never retry it or mistake the empty/partial content for an unparseable response. Every other classified status (tool_use, pause, truncated, context_exhausted) still falls through to message_ready — breaking those out into outcomes of their own is not this call's job.
    const classified = classify_model_response(message);
    if (classified.status === "refused") {
      return classified;
    }
    return { status: "message_ready", message };
  } catch (caught_error) {
    log_model_error({ round: 0, error: caught_error });
    remove_confirmed_invalid_API_key(api_key, caught_error);
    const detail = describe_request_failure(caught_error);
    call_model_log.warn(`call_model failed — ${options.model}: ${detail}`, {
      instruction: preview_for_log(options.instruction, 120),
    });
    return { status: "request_failed", detail };
  }
}

// A thin, generic seam helper — parses the first text block as JSON. Callers validate the resulting shape themselves, since each structured-output schema differs.
export function extract_structured_output(message: Message): unknown | null {
  const text_block = message.content.find(
    (block): block is Text_block => block.type === "text",
  );
  if (!text_block) return null;
  try {
    return JSON.parse(text_block.text);
  } catch {
    return null;
  }
}
