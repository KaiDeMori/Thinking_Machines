import { request_otis_reply } from "./anthropic_client_seam";
import { online_native_tools, type Model_id, type Online_model_id } from "./anthropic_models";
import type { Message_create_params, Tool } from "./anthropic_types";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { read_stored_api_key } from "../storage/technical_config_storage";

const side_call_log = create_logger("side-call");

type Side_call_shared_options = {
  instruction: string;
  context?: string;
  system?: string;
  max_tokens: number;
  tools?: Tool[];
  purpose?: string;
};

export type Side_call_options = Side_call_shared_options &
  ({ online: true; model: Online_model_id } | { online?: false; model: Model_id });

export function build_side_call_request(
  options: Side_call_options,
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
  const tools = [...(options.online ? online_native_tools : []), ...(options.tools ?? [])];
  if (tools.length > 0) request.tools = tools;
  return request;
}

export async function request_side_call(
  options: Side_call_options,
  send: typeof request_otis_reply = request_otis_reply,
): Promise<string | null> {
  const api_key = read_stored_api_key();
  if (!api_key) return null;

  const request = build_side_call_request(options);
  const outcome = await send(api_key, request, { purpose: options.purpose ?? "side_call" });
  const reply = outcome.status === "reply_ready" ? outcome.reply_text : null;
  const result_note =
    outcome.status === "refused"
      ? `refused${outcome.category ? ` (${outcome.category})` : ""}`
      : reply === null
        ? "no reply"
        : preview_for_log(reply, 120);
  side_call_log.log(
    `side call — ${options.model}${options.online ? " (online)" : ""} → ${result_note}`,
    { instruction: preview_for_log(options.instruction, 120) },
  );
  return reply;
}
