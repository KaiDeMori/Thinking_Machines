import notices_source from "../../otis/system_notices.md?raw";

import type { Stored_reply_status } from "../storage/conversation_store";
import { parse_activity_sections } from "./ruse_generator_activity";
import { fill_template } from "./text_template";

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

// Otis never receives this text — a turn-level failure's transcript entry is the model's own response (or, on tool_rounds_exhausted, the genuine tool history) captured verbatim, with no notice framing added.
export function chat_notice_for(status: Stored_reply_status): string {
  const sentence =
    status.status === "provider_transient"
      ? fill_template(system_notice_text("provider_transient"), {
          http_status: status.http_status === undefined ? "" : String(status.http_status),
        })
      : system_notice_text(status.status);
  const detail = technical_detail_of(status);
  return detail === null ? sentence : `${sentence}\n\n${detail}`;
}

// The state's payload (an HTTP status, the provider's message, a request id) is technical truth for tracing a failure, rendered as a fenced JSON block beneath the sentence and omitted when the state carries none.
export function technical_detail_of(status: Stored_reply_status): string | null {
  const { status: _status_name, ...payload } = status;
  if (Object.keys(payload).length === 0) return null;
  return "```json\n" + JSON.stringify(payload, null, 2) + "\n```";
}
