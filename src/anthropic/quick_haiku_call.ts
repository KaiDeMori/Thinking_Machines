import type Anthropic from "@anthropic-ai/sdk";

import { request_otis_reply } from "./anthropic_client_seam";
import { otis_quick_haiku_model_id } from "./anthropic_models";
import { read_stored_api_key } from "../storage/technical_config_storage";

const quick_call_max_tokens = 256;

export async function request_quick_haiku_text(
  instruction: string,
  context?: string,
): Promise<string | null> {
  const api_key = read_stored_api_key();
  if (!api_key) return null;

  const user_content = context ? `${instruction}\n\n${context}` : instruction;
  const request: Anthropic.MessageCreateParamsNonStreaming = {
    model: otis_quick_haiku_model_id,
    max_tokens: quick_call_max_tokens,
    messages: [{ role: "user", content: user_content }],
  };

  const outcome = await request_otis_reply(api_key, request);
  return outcome.status === "reply_ready" ? outcome.reply_text : null;
}
