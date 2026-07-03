import type Anthropic from "@anthropic-ai/sdk";

import { request_otis_reply } from "./anthropic_client_seam";
import { auxiliary_model } from "./anthropic_models";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { read_stored_api_key } from "../storage/technical_config_storage";

const quick_call_max_tokens = 256;

const side_call_log = create_logger("side-call");

export async function request_quick_haiku_text(
  instruction: string,
  context?: string,
): Promise<string | null> {
  const api_key = read_stored_api_key();
  if (!api_key) return null;

  const user_content = context ? `${instruction}\n\n${context}` : instruction;
  const request: Anthropic.MessageCreateParamsNonStreaming = {
    model: auxiliary_model,
    max_tokens: quick_call_max_tokens,
    messages: [{ role: "user", content: user_content }],
  };

  const outcome = await request_otis_reply(api_key, request);
  const reply = outcome.status === "reply_ready" ? outcome.reply_text : null;
  side_call_log.log("quick haiku", {
    model: auxiliary_model,
    instruction: preview_for_log(instruction, 120),
    ok: reply !== null,
    preview: reply === null ? null : preview_for_log(reply, 120),
  });
  return reply;
}
