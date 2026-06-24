import { describe, it, expect } from "vitest";

import { interpret_connection_outcome } from "@src/anthropic/connection_outcome";

// The interpreter encodes the spike's key distinctions; these are the real pass/fail gates
// for the connection-test logic (the network call itself is exercised manually in the app).
describe("interpret_connection_outcome", () => {
  it("maps a successful reply to connection_ok with the reply text", () => {
    expect(
      interpret_connection_outcome({ kind: "succeeded", reply_text: "Hello" }),
    ).toEqual({ status: "connection_ok", reply_text: "Hello" });
  });

  it("still reports connection_ok when a success carries no text", () => {
    const outcome = interpret_connection_outcome({
      kind: "succeeded",
      reply_text: null,
    });
    expect(outcome.status).toBe("connection_ok");
  });

  it("maps HTTP 401 to invalid_api_key (the request reached Anthropic)", () => {
    expect(
      interpret_connection_outcome({
        kind: "failed",
        http_status: 401,
        detail: "authentication_error",
      }),
    ).toEqual({ status: "invalid_api_key" });
  });

  it("maps a missing HTTP status to request_failed (the CORS / offline signature)", () => {
    const outcome = interpret_connection_outcome({
      kind: "failed",
      http_status: null,
      detail: "Failed to fetch",
    });
    expect(outcome.status).toBe("request_failed");
    if (outcome.status === "request_failed") {
      expect(outcome.detail).toContain("CORS");
    }
  });

  it("maps other HTTP statuses to request_failed, surfacing the status", () => {
    const outcome = interpret_connection_outcome({
      kind: "failed",
      http_status: 400,
      detail: "invalid_request_error",
    });
    expect(outcome.status).toBe("request_failed");
    if (outcome.status === "request_failed") {
      expect(outcome.detail).toContain("400");
    }
  });
});
