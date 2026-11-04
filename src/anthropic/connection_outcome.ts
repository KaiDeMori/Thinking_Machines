// A missing HTTP status is the CORS / offline signature; any HTTP status means the request actually reached Anthropic.
export type Connection_test_outcome =
  | { status: "connection_ok" }
  | { status: "models_missing"; missing_model_ids: string[] }
  | { status: "invalid_api_key" }
  | { status: "API_key_refused" }
  | { status: "request_failed"; detail: string };

export interface Connection_failure {
  http_status: number | null;
  detail: string;
}

/** Without an HTTP status, only the probe's verdict says whether Anthropic answered; a caller that does not probe leaves both open. */
export function interpret_connection_failure(
  failure: Connection_failure,
  anthropic_answered?: boolean,
): { status: "invalid_api_key" } | { status: "API_key_refused" } | { status: "request_failed"; detail: string } {
  if (failure.http_status === 401) {
    return { status: "invalid_api_key" };
  }
  if (failure.http_status === null && anthropic_answered === true) return { status: "API_key_refused" };
  return { status: "request_failed", detail: describe_failure(failure, anthropic_answered) };
}

function describe_failure(failure: Connection_failure, anthropic_answered: boolean | undefined): string {
  if (failure.http_status === null && anthropic_answered === false) {
    return "Anthropic could not be reached. " + failure.detail;
  }
  if (failure.http_status === null) {
    return (
      "No answer from Anthropic reached Otis — no HTTP status came back. " +
      "You may be offline, or the browser blocked Anthropic's answer. " +
      failure.detail
    );
  }
  return "HTTP " + failure.http_status + " — " + failure.detail;
}
