// A missing HTTP status is the CORS / offline signature; any HTTP status means the request actually reached OpenAI.
export type OpenAI_connection_outcome =
  | { status: "connection_ok" }
  | { status: "invalid_api_key" }
  | { status: "request_failed"; detail: string };

export interface OpenAI_connection_failure {
  http_status: number | null;
  detail: string;
}

export function interpret_OpenAI_connection_failure(
  failure: OpenAI_connection_failure,
): { status: "invalid_api_key" } | { status: "request_failed"; detail: string } {
  if (failure.http_status === 401) {
    return { status: "invalid_api_key" };
  }
  return { status: "request_failed", detail: describe_failure(failure) };
}

function describe_failure(failure: OpenAI_connection_failure): string {
  if (failure.http_status === null) {
    return (
      "The request did not reach OpenAI — no HTTP status came back. " +
      "This is the network / CORS-block signature, or you may be offline. " +
      failure.detail
    );
  }
  return "HTTP " + failure.http_status + " — " + failure.detail;
}
