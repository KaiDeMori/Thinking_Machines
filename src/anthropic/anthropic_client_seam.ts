import Anthropic from "@anthropic-ai/sdk";

import { soki_testing_model_id } from "./anthropic_models";
import {
  interpret_connection_outcome,
  type Connection_attempt_result,
  type Connection_test_outcome,
} from "./connection_outcome";

// The thin internal seam around the Anthropic SDK (see planning/model_providers.md —
// "a thin internal seam around the call ... for testability", Anthropic-native, not a
// provider abstraction). It does two things: confirm a key reaches Anthropic, and execute
// an assembled Soki turn. Building the request is pure and lives elsewhere (src/soki/);
// this seam only performs the network call and reduces the result to a plain outcome.

// The cheap, fast model used purely to validate the key — exactly the spike's test call.
// Soki proper runs on the primary model; the testing model is for cheap checks and eval
// iteration (see anthropic_models.ts).
const connection_test_model = soki_testing_model_id;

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

// The outcome of one assembled Soki turn, reduced to what the page renders.
export type Soki_reply_outcome =
  | { status: "reply_ready"; reply_text: string }
  | { status: "request_failed"; detail: string };

export async function request_soki_reply(
  api_key: string,
  request: Anthropic.MessageCreateParamsNonStreaming,
): Promise<Soki_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  try {
    const message = await anthropic_client.messages.create(request);
    return { status: "reply_ready", reply_text: extract_all_text(message) };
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

function extract_all_text(message: Anthropic.Message): string {
  const text = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
  return text || "(Soki's reply contained no text.)";
}

// Reuses the connection interpreter so a Soki turn and the key test agree on what a failure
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
