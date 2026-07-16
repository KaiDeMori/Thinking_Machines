import type Anthropic from "@anthropic-ai/sdk";

import { request_otis_reply } from "./anthropic_client_seam";
import type { Model_id, Online_model_id } from "./anthropic_models";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { read_stored_api_key } from "../storage/technical_config_storage";

const side_call_log = create_logger("side-call");

// The native online tools, attached whenever a side-call opts in. Server-executed and
// dispatch-less, unlike the app's own custom tools.
const online_tools: Anthropic.ToolUnion[] = [
  { name: "web_search", type: "web_search_20260209" },
  { name: "web_fetch", type: "web_fetch_20260209" },
];

type Side_call_shared_options = {
  instruction: string;
  context?: string;
  system?: string;
  max_tokens: number;
  tools?: Anthropic.Tool[];
};

export type Side_call_options = Side_call_shared_options &
  ({ online: true; model: Online_model_id } | { online?: false; model: Model_id });

export function build_side_call_request(
  options: Side_call_options,
): Anthropic.MessageCreateParamsNonStreaming {
  const user_content = options.context
    ? `${options.instruction}\n\n${options.context}`
    : options.instruction;
  const request: Anthropic.MessageCreateParamsNonStreaming = {
    model: options.model,
    max_tokens: options.max_tokens,
    messages: [{ role: "user", content: user_content }],
  };
  if (options.system) request.system = options.system;
  const tools = [...(options.online ? online_tools : []), ...(options.tools ?? [])];
  if (tools.length > 0) request.tools = tools;
  return request;
}

export async function request_side_call(options: Side_call_options): Promise<string | null> {
  const api_key = read_stored_api_key();
  if (!api_key) return null;

  const request = build_side_call_request(options);
  const outcome = await request_otis_reply(api_key, request);
  const reply = outcome.status === "reply_ready" ? outcome.reply_text : null;
  side_call_log.log("side call", {
    model: options.model,
    online: Boolean(options.online),
    instruction: preview_for_log(options.instruction, 120),
    ok: reply !== null,
    preview: reply === null ? null : preview_for_log(reply, 120),
  });
  return reply;
}
