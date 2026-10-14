import type { Message_param } from "../anthropic/anthropic_types";
import { render_message_timestamp_block } from "./message_timestamp";
import { otis_meet_otis_meeting_note } from "./otis_prose_layers";
import { escape_on_screen_markers } from "./on_screen";

const meeting_note_tag = "meeting_note";

// The tag marks the block as not the person's words: otis/chat_legend.md tells Otis that the person's messages are their own. The model receives the rather-not-say label in the interface language and never sees `wraps`, so the note is what tells Otis that its reply closes the meeting.
export function render_meeting_note(): string {
  return `<${meeting_note_tag}>${otis_meet_otis_meeting_note.trim()}</${meeting_note_tag}>`;
}

// The timestamp block, when `sent_at` is given, goes ahead of the label and the note.
export function compose_rather_not_say_user_message(label: string, sent_at?: Date): Message_param {
  return {
    role: "user",
    content: [
      ...(sent_at === undefined ? [] : [render_message_timestamp_block(sent_at)]),
      { type: "text", text: escape_on_screen_markers(label) },
      { type: "text", text: render_meeting_note() },
    ],
  };
}
