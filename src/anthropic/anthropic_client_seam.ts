import Anthropic from "@anthropic-ai/sdk";

import {
  interpret_connection_outcome,
  type Connection_attempt_result,
  type Connection_test_outcome,
} from "./connection_outcome";

// The thin internal seam around the Anthropic SDK (see planning/model_providers.md —
// "a thin internal seam around the call ... for testability", Anthropic-native, not a
// provider abstraction). M0 needs only one operation: confirm a key reaches Anthropic.

// The cheap, fast model used purely to validate the key — exactly the spike's test call.
// Soki proper runs on Opus 4.8; Haiku is for cheap checks and eval iteration.
const connection_test_model = "claude-haiku-4-5";

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  const anthropic_client = new Anthropic({
    apiKey: api_key,
    // The page is a static browser client. This opts the SDK into browser-origin calls and
    // sends the anthropic-dangerous-direct-browser-access header — verified to work and
    // accepted for this bring-your-own-key app (see planning/model_providers.md).
    dangerouslyAllowBrowser: true,
  });

  const attempt = await attempt_connection_test(anthropic_client);
  return interpret_connection_outcome(attempt);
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
