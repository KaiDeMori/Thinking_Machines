// The result of a key/connection test, and the pure function that derives it.
//
// A real network call cannot be unit-tested offline, so interpretation is split out from
// the call itself: the seam (anthropic_client_seam.ts) reduces whatever the SDK does into
// a plain Connection_attempt_result, and this pure function turns that into the outcome
// the UI shows. The distinctions mirror the browser-direct-call spike findings
// (anthropic_experiments/): a missing HTTP status is the CORS / offline signature, while
// any HTTP status means the request actually reached Anthropic.

export type Connection_test_outcome =
  | { status: "connection_ok"; reply_text: string }
  | { status: "invalid_api_key" }
  | { status: "request_failed"; detail: string };

// A provider-agnostic summary of what the test call did, decoupled from the SDK so the
// interpretation below is trivially testable.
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

  // The request reached Anthropic but the key was rejected — the one failure worth its own
  // user-facing message.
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
