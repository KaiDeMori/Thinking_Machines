import Anthropic from "@anthropic-ai/sdk";

import type { Message, Refusal_stop_details } from "./anthropic_types";

// The shared resolve layer for model calls: detect once, interpret per situation.
// classify_model_response owns tier 2 (HTTP 200, a non-answer stop_reason); classify_request_failure owns tier 1 (the SDK call itself throwing). Content-tier distinctions (e.g. an end_turn reply with no text) stay the caller's, since the API gives no signal for those.

export type Model_response_outcome =
  | { status: "completed" }
  | { status: "refused"; category?: NonNullable<Refusal_stop_details["category"]>; explanation?: string }
  | { status: "truncated" }
  | { status: "context_exhausted" }
  | { status: "tool_use" }
  | { status: "pause" };

export function classify_model_response(message: Message): Model_response_outcome {
  switch (message.stop_reason) {
    case "end_turn":
    case "stop_sequence":
      return { status: "completed" };
    case "refusal": {
      const details = message.stop_details;
      return {
        status: "refused",
        ...(details?.category ? { category: details.category } : {}),
        ...(details?.explanation ? { explanation: details.explanation } : {}),
      };
    }
    case "max_tokens":
      return { status: "truncated" };
    case "tool_use":
      return { status: "tool_use" };
    case "pause_turn":
      return { status: "pause" };
    case "model_context_window_exceeded":
      return { status: "context_exhausted" };
    default:
      throw new Error(`classify_model_response: unrecognized stop_reason '${String(message.stop_reason)}'`);
  }
}

export interface Request_failure_payload {
  http_status?: number;
  error_type?: Anthropic.ErrorType;
  message: string;
  request_id?: string;
}

export type Request_failure_outcome =
  | ({ status: "request_unreachable" } & Request_failure_payload)
  | ({ status: "access_rejected" } & Request_failure_payload)
  | ({ status: "provider_transient" } & Request_failure_payload)
  | ({ status: "request_invalid" } & Request_failure_payload);

// The outcome classify_model_response answers for the stop reason model_context_window_exceeded. A request the server refuses for its length resolves to the same outcome, so it carries no payload here either.
type Context_exhausted_outcome = Extract<Model_response_outcome, { status: "context_exhausted" }>;

// An error event of a stream arrives after the stream's HTTP 200, so its APIError carries the event's error type and no status. A CORS-hidden refusal carries neither.
export function is_stream_error_event(
  caught_error: unknown,
): caught_error is InstanceType<typeof Anthropic.APIError> & { type: Anthropic.ErrorType } {
  return caught_error instanceof Anthropic.APIError && caught_error.status === undefined && caught_error.type != null;
}

export function classify_request_failure(
  caught_error: unknown,
): Request_failure_outcome | Context_exhausted_outcome {
  if (is_stream_error_event(caught_error)) {
    const { message, type: error_type, requestID: request_id } = caught_error;
    return {
      status: classify_error_type(error_type),
      message,
      error_type,
      ...(request_id ? { request_id } : {}),
    };
  }
  if (!(caught_error instanceof Anthropic.APIError) || caught_error.status == null) {
    return {
      status: "request_unreachable",
      message: caught_error instanceof Error ? caught_error.message : String(caught_error),
      ...(caught_error instanceof Anthropic.APIError && caught_error.requestID
        ? { request_id: caught_error.requestID }
        : {}),
    };
  }
  const { status: http_status, message, requestID: request_id } = caught_error;
  // The server refuses a request whose input alone outgrows the context window before any reply begins. That is the same end of the conversation as the stop reason model_context_window_exceeded, where a reply ran out, so it is the same outcome. Every other 400 stays request_invalid.
  if (http_status === 400 && is_prompt_too_long_message(message)) {
    return { status: "context_exhausted" };
  }
  const error_type = caught_error.type ?? undefined;
  return {
    status: classify_http_status(http_status),
    http_status,
    message,
    ...(error_type ? { error_type } : {}),
    ...(request_id ? { request_id } : {}),
  };
}

// The server words this refusal "prompt is too long: <n> tokens > <m> maximum"; the counts differ per request, so only the phrase is matched, whatever its case.
function is_prompt_too_long_message(message: string): boolean {
  return message.toLowerCase().includes("prompt is too long");
}

// Every status not listed below is bucketed by its HTTP class, since 5xx is overwhelmingly the server's own fault (retryable) and anything else is ours.
function classify_http_status(
  http_status: number,
): "access_rejected" | "provider_transient" | "request_invalid" {
  if (http_status === 401 || http_status === 403) return "access_rejected";
  if (http_status === 429 || http_status === 500 || http_status === 529) return "provider_transient";
  if (http_status === 400 || http_status === 404 || http_status === 413) return "request_invalid";
  return http_status >= 500 ? "provider_transient" : "request_invalid";
}

// Classified as classify_http_status classifies the HTTP status each error type answers with outside a stream. An error type this build does not know arrives after the request was accepted, so it counts as the provider's.
function classify_error_type(
  error_type: Anthropic.ErrorType,
): "access_rejected" | "provider_transient" | "request_invalid" {
  switch (error_type) {
    case "authentication_error":
    case "permission_error":
      return "access_rejected";
    case "invalid_request_error":
    case "not_found_error":
    case "billing_error":
      return "request_invalid";
    case "rate_limit_error":
    case "timeout_error":
    case "overloaded_error":
    case "api_error":
    default:
      return "provider_transient";
  }
}
