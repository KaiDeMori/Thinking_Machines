import type { Message_param } from "../anthropic/anthropic_types";

export function render_meeting_opening(
  strings: { sit_down_message: string; otis_opening_paragraphs: string[] },
): Message_param[] {
  return [
    { role: "user", content: strings.sit_down_message },
    { role: "assistant", content: strings.otis_opening_paragraphs.join("\n\n") },
  ];
}
