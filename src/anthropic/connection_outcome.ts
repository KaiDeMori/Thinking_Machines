// A missing HTTP status is the CORS / offline signature; any HTTP status means the request
// actually reached Anthropic. (Established by the browser-direct-call spike in anthropic_experiments/.)
export type Connection_test_outcome =
  | { status: "connection_ok" }
  | { status: "models_missing"; missing_model_ids: string[] }
  | { status: "compaction_unsupported" }
  | { status: "invalid_api_key" }
  | { status: "request_failed"; detail: string };

export interface Connection_failure {
  http_status: number | null;
  detail: string;
}

export function interpret_connection_failure(
  failure: Connection_failure,
): { status: "invalid_api_key" } | { status: "request_failed"; detail: string } {
  if (failure.http_status === 401) {
    return { status: "invalid_api_key" };
  }
  return { status: "request_failed", detail: describe_failure(failure) };
}

function describe_failure(failure: Connection_failure): string {
  if (failure.http_status === null) {
    return (
      "The request did not reach Anthropic — no HTTP status came back. " +
      "This is the network / CORS-block signature, or you may be offline. " +
      failure.detail
    );
  }
  return "HTTP " + failure.http_status + " — " + failure.detail;
}
