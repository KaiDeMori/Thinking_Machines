import Anthropic from "@anthropic-ai/sdk";

// The shared resolve layer for model calls (planning/otis/resolve_and_assemble.md): detect once,
// interpret per situation. classify_model_response owns tier 2 (HTTP 200, a non-answer stop_reason);
// classify_request_failure owns tier 1 (the SDK call itself throwing). Content-tier distinctions
// (e.g. an end_turn reply with no text) stay the caller's, since the API gives no signal for those.

export type Model_response_outcome =
  | { status: "completed" }
  | { status: "refused"; category?: NonNullable<Anthropic.RefusalStopDetails["category"]>; explanation?: string }
  | { status: "truncated" }
  | { status: "context_exhausted" }
  | { status: "tool_use" }
  | { status: "pause" };

export function classify_model_response(message: Anthropic.Message): Model_response_outcome {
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
    default: {
      // "model_context_window_exceeded" exists on the API's wire format but only on the SDK's
      // BetaStopReason type — the stable StopReason this app's non-streaming, non-beta calls are
      // typed against does not declare it, so it cannot be a `case` label above. Widened through a
      // string-typed local so the comparison still type-checks.
      const raw_stop_reason: string | null = message.stop_reason;
      if (raw_stop_reason === "model_context_window_exceeded") {
        return { status: "context_exhausted" };
      }
      throw new Error(`classify_model_response: unrecognized stop_reason '${String(message.stop_reason)}'`);
    }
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

export function classify_request_failure(caught_error: unknown): Request_failure_outcome {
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
  const error_type = caught_error.type ?? undefined;
  return {
    status: classify_http_status(http_status),
    http_status,
    message,
    ...(error_type ? { error_type } : {}),
    ...(request_id ? { request_id } : {}),
  };
}

// Anthropic's documented error codes are exactly these eight, split across the three buckets
// below. Anything else is a status this app has never seen documented — bucketed by HTTP class,
// since 5xx is overwhelmingly the server's own fault (retryable) and anything else is ours.
function classify_http_status(
  http_status: number,
): "access_rejected" | "provider_transient" | "request_invalid" {
  if (http_status === 401 || http_status === 403) return "access_rejected";
  if (http_status === 429 || http_status === 500 || http_status === 529) return "provider_transient";
  if (http_status === 400 || http_status === 404 || http_status === 413) return "request_invalid";
  return http_status >= 500 ? "provider_transient" : "request_invalid";
}
