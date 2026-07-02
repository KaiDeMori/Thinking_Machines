// A missing HTTP status is the CORS / offline signature; any HTTP status means the request
// actually reached Anthropic. (Established by the browser-direct-call spike in anthropic_experiments/.)
export type Connection_test_outcome =
  | { status: "connection_ok"; reply_text: string }
  | { status: "invalid_api_key" }
  | { status: "request_failed"; detail: string };

export type Connection_attempt_result =
  | { kind: "succeeded"; reply_text: string | null }
  | { kind: "failed"; http_status: number | null; detail: string };

export function interpret_connection_outcome(
  attempt: Connection_attempt_result,
): Connection_test_outcome {
  if (attempt.kind === "succeeded") {
    return {
      status: "connection_ok",
      reply_text: attempt.reply_text ?? "(reply contained no text)",
    };
  }

  if (attempt.http_status === 401) {
    return { status: "invalid_api_key" };
  }

  return { status: "request_failed", detail: describe_failure(attempt) };
}

function describe_failure(attempt: {
  http_status: number | null;
  detail: string;
}): string {
  if (attempt.http_status === null) {
    return (
      "The request did not reach Anthropic — no HTTP status came back. " +
      "This is the network / CORS-block signature, or you may be offline. " +
      attempt.detail
    );
  }
  return "HTTP " + attempt.http_status + " — " + attempt.detail;
}
