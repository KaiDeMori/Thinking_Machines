import notices_source from "../../otis/system_notices.md?raw";

import type { Stored_reply_status } from "../storage/topic_store";
import { parse_activity_sections } from "./ruse_generator_activity";
import { escape_shown_in_chat_markers, wrap_shown_in_chat } from "./shown_in_chat";
import { fill_template } from "./text_template";

// The person-facing chat sentences and the to_otis framing line live in authored markdown, never in
// TypeScript — same discipline as the activity texts. Each "## name" heading opens one named notice.
const notice_sections = parse_activity_sections(notices_source);

function system_notice_text(section_name: string): string {
  const text = notice_sections[section_name];
  if (text === undefined) {
    throw new Error(`The system notices are missing a '${section_name}' section.`);
  }
  return text;
}

// The only notice that carries a {{placeholder}}. system_notices.test.ts keeps the markdown honest:
// every placeholder a section uses is one of these declared keys.
export const templated_notice_keys: Record<string, readonly string[]> = {
  provider_transient: ["http_status"],
};

// The one authored chat sentence a resolved failure shows the person — and, wrapped in
// <shown_in_chat>, the identical copy Otis replays. Both sides read this, so the on-screen sentence
// and Otis's copy cannot drift.
export function chat_notice_for(status: Stored_reply_status): string {
  if (status.status === "provider_transient") {
    return fill_template(system_notice_text("provider_transient"), {
      http_status: status.http_status === undefined ? "" : String(status.http_status),
    });
  }
  return system_notice_text(status.status);
}

// The block Otis receives in place of its reply on a failed turn: the shared framing line, the
// person-visible notice as an on-screen block, then the labeled background values assembled from the
// payload. The block owns its escaping — the only untrusted values are the API message and the
// refusal explanation.
export function build_failure_block_to_otis(status: Stored_reply_status): string {
  const parts = [system_notice_text("to_otis_framing"), wrap_shown_in_chat(chat_notice_for(status))];
  const background = failure_background_lines(status);
  if (background.length > 0) parts.push(background.join("\n"));
  return parts.join("\n\n");
}

function failure_background_lines(status: Stored_reply_status): string[] {
  switch (status.status) {
    case "reply_truncated":
      return status.output_tokens === undefined ? [] : [`Output tokens: ${status.output_tokens}`];
    case "reply_empty":
      return [`Content block types: ${status.content_block_types.join(", ") || "none"}`];
    case "refused":
      return [
        ...(status.category ? [`Category: ${status.category}`] : []),
        ...(status.explanation ? [`Explanation: ${escape_shown_in_chat_markers(status.explanation)}`] : []),
      ];
    case "context_exhausted":
      return [];
    case "tool_rounds_exhausted":
      return [`Round limit: ${status.round_limit}`];
    case "request_unreachable":
    case "access_rejected":
    case "provider_transient":
    case "request_invalid":
      return [
        ...(status.http_status === undefined ? [] : [`HTTP status: ${status.http_status}`]),
        ...(status.error_type ? [`Error type: ${status.error_type}`] : []),
        `Message: ${escape_shown_in_chat_markers(status.message)}`,
        ...(status.request_id ? [`Request id: ${status.request_id}`] : []),
      ];
  }
}
