import { describe, it, expect } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import {
  classify_model_response,
  classify_request_failure,
} from "@src/anthropic/model_response_outcome";
import type { Message, Refusal_stop_details } from "@src/anthropic/anthropic_types";

function message_with(
  stop_reason: string | null,
  stop_details: Refusal_stop_details | null = null,
): Message {
  return { stop_reason, stop_details, content: [] } as unknown as Message;
}

describe("classify_model_response", () => {
  it("resolves end_turn to completed", () => {
    expect(classify_model_response(message_with("end_turn"))).toEqual({ status: "completed" });
  });

  it("resolves stop_sequence to completed", () => {
    expect(classify_model_response(message_with("stop_sequence"))).toEqual({ status: "completed" });
  });

  it("resolves a refusal with no stop_details to a bare refused outcome", () => {
    expect(classify_model_response(message_with("refusal"))).toEqual({ status: "refused" });
  });

  it("carries category and explanation from stop_details when both are present", () => {
    const details: Refusal_stop_details = {
      category: "cyber",
      explanation: "This falls under a restricted category.",
      type: "refusal",
      fallback_credit_token: null,
      fallback_has_prefill_claim: null,
      recommended_model: null,
    };
    expect(classify_model_response(message_with("refusal", details))).toEqual({
      status: "refused",
      category: "cyber",
      explanation: "This falls under a restricted category.",
    });
  });

  it("omits category or explanation individually when the SDK gives null for one of them", () => {
    const only_category: Refusal_stop_details = {
      category: "bio",
      explanation: null,
      type: "refusal",
      fallback_credit_token: null,
      fallback_has_prefill_claim: null,
      recommended_model: null,
    };
    expect(classify_model_response(message_with("refusal", only_category))).toEqual({
      status: "refused",
      category: "bio",
    });
  });

  it("resolves max_tokens to truncated", () => {
    expect(classify_model_response(message_with("max_tokens"))).toEqual({ status: "truncated" });
  });

  it("resolves tool_use to tool_use", () => {
    expect(classify_model_response(message_with("tool_use"))).toEqual({ status: "tool_use" });
  });

  it("resolves pause_turn to pause", () => {
    expect(classify_model_response(message_with("pause_turn"))).toEqual({ status: "pause" });
  });

  it("resolves compaction to pause, the same resume handling as pause_turn", () => {
    expect(classify_model_response(message_with("compaction"))).toEqual({ status: "pause" });
  });

  it("resolves the beta-only model_context_window_exceeded stop_reason to context_exhausted", () => {
    expect(classify_model_response(message_with("model_context_window_exceeded"))).toEqual({
      status: "context_exhausted",
    });
  });

  it("throws on a stop_reason it does not recognize", () => {
    expect(() => classify_model_response(message_with("something_new"))).toThrow();
  });

  it("throws on a null stop_reason (only possible in streaming, which this app never uses)", () => {
    expect(() => classify_model_response(message_with(null))).toThrow();
  });
});

describe("classify_request_failure", () => {
  // APIError.makeMessage prefixes the given message with the status code whenever status is
  // truthy (see @anthropic-ai/sdk/core/error.js) — .message is never the bare string we pass in.
  function api_error(
    status: number,
    raw_message: string,
    { type, request_id }: { type?: Anthropic.ErrorType; request_id?: string } = {},
  ): APIError {
    const headers = request_id ? new Headers({ "request-id": request_id }) : undefined;
    return new Anthropic.APIError(status, undefined, raw_message, headers, type ?? null);
  }

  function with_status(status: number, raw_message: string): string {
    return `${status} ${raw_message}`;
  }

  it("maps a non-APIError throw to request_unreachable", () => {
    expect(classify_request_failure(new Error("boom"))).toEqual({
      status: "request_unreachable",
      message: "boom",
    });
  });

  it("maps a non-Error throw to request_unreachable via String()", () => {
    expect(classify_request_failure("just a string")).toEqual({
      status: "request_unreachable",
      message: "just a string",
    });
  });

  it("maps a connection-level APIError (no HTTP status) to request_unreachable", () => {
    const outcome = classify_request_failure(new Anthropic.APIConnectionError({ message: "offline" }));
    expect(outcome).toEqual({ status: "request_unreachable", message: "offline" });
  });

  it.each([401, 403])("maps HTTP %i to access_rejected", (status) => {
    const outcome = classify_request_failure(api_error(status, "denied", { type: "authentication_error" }));
    expect(outcome).toEqual({
      status: "access_rejected",
      http_status: status,
      message: with_status(status, "denied"),
      error_type: "authentication_error",
    });
  });

  it.each([429, 500, 529])("maps HTTP %i to provider_transient", (status) => {
    const outcome = classify_request_failure(api_error(status, "try again"));
    expect(outcome).toEqual({
      status: "provider_transient",
      http_status: status,
      message: with_status(status, "try again"),
    });
  });

  it.each([400, 404, 413])("maps HTTP %i to request_invalid", (status) => {
    const outcome = classify_request_failure(api_error(status, "bad request"));
    expect(outcome).toEqual({
      status: "request_invalid",
      http_status: status,
      message: with_status(status, "bad request"),
    });
  });

  it("buckets an undocumented 5xx status as provider_transient", () => {
    const outcome = classify_request_failure(api_error(503, "unavailable"));
    expect(outcome).toEqual({
      status: "provider_transient",
      http_status: 503,
      message: with_status(503, "unavailable"),
    });
  });

  it("buckets an undocumented non-5xx status as request_invalid", () => {
    const outcome = classify_request_failure(api_error(422, "unprocessable"));
    expect(outcome).toEqual({
      status: "request_invalid",
      http_status: 422,
      message: with_status(422, "unprocessable"),
    });
  });

  it("includes the request id when the response header carries one", () => {
    const outcome = classify_request_failure(api_error(500, "server error", { request_id: "req_123" }));
    expect(outcome).toEqual({
      status: "provider_transient",
      http_status: 500,
      message: with_status(500, "server error"),
      request_id: "req_123",
    });
  });
});
