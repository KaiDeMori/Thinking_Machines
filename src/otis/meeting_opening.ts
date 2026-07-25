import type { Message_param } from "../anthropic/anthropic_types";

// The meeting's first messages, rendered fresh each request and never persisted — the same
// structural role render_topic_opening fills for a topic. Otis's self-introduction is fixed
// interface copy, not model-generated, so it rides here as a static assistant message rather than
// as a stored turn: the model still sees it as something it already said.
export function render_meeting_opening(
  strings: { sit_down_message: string; otis_opening_paragraphs: string[] },
): Message_param[] {
  return [
    { role: "user", content: strings.sit_down_message },
    { role: "assistant", content: strings.otis_opening_paragraphs.join("\n\n") },
  ];
}
