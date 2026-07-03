import { describe, it, expect } from "vitest";

import { interpret_connection_failure } from "@src/anthropic/connection_outcome";

describe("interpret_connection_failure", () => {
  it("maps HTTP 401 to invalid_api_key (the request reached Anthropic)", () => {
    expect(
      interpret_connection_failure({ http_status: 401, detail: "authentication_error" }),
    ).toEqual({ status: "invalid_api_key" });
  });

  it("maps a missing HTTP status to request_failed (the CORS / offline signature)", () => {
    const outcome = interpret_connection_failure({
      http_status: null,
      detail: "Failed to fetch",
    });
    expect(outcome.status).toBe("request_failed");
    if (outcome.status === "request_failed") {
      expect(outcome.detail).toContain("CORS");
    }
  });

  it("maps other HTTP statuses to request_failed, surfacing the status", () => {
    const outcome = interpret_connection_failure({
      http_status: 400,
      detail: "invalid_request_error",
    });
    expect(outcome.status).toBe("request_failed");
    if (outcome.status === "request_failed") {
      expect(outcome.detail).toContain("400");
    }
  });
});
