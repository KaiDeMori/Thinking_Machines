import notices_source from "../../otis/system_notices.md?raw";

import type { Stored_reply_status } from "../storage/topic_store";
import { parse_activity_sections } from "./ruse_generator_activity";
import { fill_template } from "./text_template";

// The person-facing chat sentences live in authored markdown, never in TypeScript — same discipline
// as the activity texts. Each "## name" heading opens one named notice.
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

// The one authored chat sentence a resolved failure shows the person, rendered fresh from
// resolved_status every time the turn is displayed. Otis never receives this text: a turn-level
// failure's transcript entry is the model's own response (or, on tool_rounds_exhausted, the genuine
// tool history) captured verbatim, with no notice framing added.
export function chat_notice_for(status: Stored_reply_status): string {
  if (status.status === "provider_transient") {
    return fill_template(system_notice_text("provider_transient"), {
      http_status: status.http_status === undefined ? "" : String(status.http_status),
    });
  }
  return system_notice_text(status.status);
}
