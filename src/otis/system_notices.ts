import notices_source from "../../otis/system_notices.md?raw";

import type { Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import { parse_activity_sections } from "./ruse_generator_activity";
import { assert_template_keys, fill_template } from "./text_template";

// Person-facing chat sentences live in authored markdown, never in TypeScript — same discipline as the activity texts.
const notice_sections = parse_activity_sections(notices_source);

function system_notice_text(section_name: string): string {
  const text = notice_sections[section_name];
  if (text === undefined) {
    throw new Error(`The system notices are missing a '${section_name}' section.`);
  }
  return text;
}

// The only notice that carries a {{placeholder}}; every placeholder a section uses must be one of these declared keys.
export const templated_notice_keys: Record<string, readonly string[]> = {
  provider_transient: ["http_status"],
};

assert_template_keys(notice_sections, templated_notice_keys, "otis/system_notices.md");

// The tier-1 (request-level) failures share one shape; only their discriminant differs.
interface Request_failure_fields {
  http_status?: number;
  error_type?: string;
  message: string;
  request_id?: string;
}

// A failed reply reduced to what its notice needs: the reply-outcome failure without its entries, its transcript, and its reply text. chat_notice_for derives the notice from it.
export type Reply_failure =
  | { status: "reply_truncated"; output_tokens?: number }
  | { status: "reply_empty"; content_block_types: string[] }
  | { status: "refused"; category?: string; explanation?: string }
  | { status: "context_exhausted" }
  | { status: "tool_rounds_exhausted"; round_limit: number }
  | ({
      status: "request_unreachable" | "access_rejected" | "provider_transient" | "request_invalid";
    } & Request_failure_fields);

// Keeps only what the notice needs, because a failed turn stores nothing.
export function to_reply_failure(
  outcome: Exclude<Otis_reply_outcome, { status: "reply_ready" }>,
): Reply_failure {
  switch (outcome.status) {
    case "reply_truncated":
      return {
        status: "reply_truncated",
        ...(outcome.output_tokens === undefined ? {} : { output_tokens: outcome.output_tokens }),
      };
    case "reply_empty":
      return { status: "reply_empty", content_block_types: outcome.content_block_types };
    case "refused":
      return {
        status: "refused",
        ...(outcome.category ? { category: outcome.category } : {}),
        ...(outcome.explanation ? { explanation: outcome.explanation } : {}),
      };
    case "context_exhausted":
      return { status: "context_exhausted" };
    case "tool_rounds_exhausted":
      return { status: "tool_rounds_exhausted", round_limit: outcome.round_limit };
    case "request_unreachable":
    case "access_rejected":
    case "provider_transient":
    case "request_invalid":
      return {
        status: outcome.status,
        ...(outcome.http_status === undefined ? {} : { http_status: outcome.http_status }),
        ...(outcome.error_type ? { error_type: outcome.error_type } : {}),
        message: outcome.message,
        ...(outcome.request_id ? { request_id: outcome.request_id } : {}),
      };
  }
}

// Otis never receives this text: a failed turn stores nothing, so the notice reaches the person only.
export function chat_notice_for(failure: Reply_failure): string {
  const sentence =
    failure.status === "provider_transient"
      ? fill_template(system_notice_text("provider_transient"), {
          http_status: failure.http_status === undefined ? "" : String(failure.http_status),
        })
      : system_notice_text(failure.status);
  const detail = technical_detail_of(failure);
  return detail === null ? sentence : `${sentence}\n\n${detail}`;
}

// The state's payload (an HTTP status, the provider's message, a request id) is technical truth for tracing a failure, rendered as a fenced JSON block beneath the sentence and omitted when the state carries none.
export function technical_detail_of(failure: Reply_failure): string | null {
  const { status: _status_name, ...payload } = failure;
  if (Object.keys(payload).length === 0) return null;
  return "```json\n" + JSON.stringify(payload, null, 2) + "\n```";
}
