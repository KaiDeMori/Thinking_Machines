import type { Message_param } from "../anthropic/anthropic_types";
import { person_information_heading } from "../storage/person_information_store";
import type { Otis_user_context } from "./otis_user_context";
import { escape_shown_in_chat_markers } from "./shown_in_chat";

const empty_state_placeholder = "(empty — nothing written here yet)";

// One assistant message carrying the current state of both mutable sources — person information
// and notebook page titles — rendered fresh from the stores at request-composition time and never
// persisted. Renders whenever a person record exists or at least one page title does; the
// no-record case alone returns null.
export function render_standing_note(user_context: Otis_user_context): Message_param | null {
  const page_titles = user_context.notebook_page_titles ?? [];
  if (user_context.person_information === null && page_titles.length === 0) return null;

  const content = [
    render_tag_section("my_notes_on_this_person", render_person_section(user_context.person_information)),
    render_tag_section("my_notebook_pages", render_pages_section(page_titles)),
  ].join("\n\n");

  return { role: "assistant", content };
}

function render_person_section(person_information: string | null): string {
  const body = escape_shown_in_chat_markers(person_information?.trim() || empty_state_placeholder);
  return `# ${person_information_heading}\n\n${body}`;
}

function render_pages_section(page_titles: string[]): string {
  if (page_titles.length === 0) return empty_state_placeholder;
  return page_titles.map((title) => `- ${escape_shown_in_chat_markers(title)}`).join("\n");
}

function render_tag_section(tag: string, content: string): string {
  return `<${tag}>\n\n${content}\n\n</${tag}>`;
}

// The note's slot is logical, not positional: after the newest compaction block if one exists
// anywhere in the replayed transcript (a note left before it would sit in the span the server
// drops), else after the topic opening — today's behavior, unchanged before compaction has ever
// happened.
export function place_standing_note(
  conversation_opening: Message_param[],
  replayed_turns: Message_param[],
  standing_note: Message_param | null,
): Message_param[] {
  if (!standing_note) return [...conversation_opening, ...replayed_turns];
  const boundary = last_compaction_boundary_index(replayed_turns);
  if (boundary === null) return [...conversation_opening, standing_note, ...replayed_turns];
  return [
    ...conversation_opening,
    ...replayed_turns.slice(0, boundary + 1),
    standing_note,
    ...replayed_turns.slice(boundary + 1),
  ];
}

function last_compaction_boundary_index(messages: Message_param[]): number | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const content = messages[i].content;
    if (typeof content !== "string" && content.some((block) => block.type === "compaction")) return i;
  }
  return null;
}
