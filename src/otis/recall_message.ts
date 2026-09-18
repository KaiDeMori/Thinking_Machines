import type { Message_param } from "../anthropic/anthropic_types";
import { person_information_heading } from "../storage/person_information_store";
import type { Otis_user_context } from "./otis_user_context";
import { escape_shown_in_chat_markers } from "./shown_in_chat";

const empty_state_placeholder = "(empty — nothing written here yet)";

// Rendered fresh from the stores at request-composition time and never persisted.
export function render_recall_message(user_context: Otis_user_context): Message_param | null {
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

export function place_recall_message(
  conversation_opening: Message_param[],
  replayed_turns: Message_param[],
  recall_message: Message_param | null,
): Message_param[] {
  if (!recall_message) return [...conversation_opening, ...replayed_turns];
  return [...conversation_opening, recall_message, ...replayed_turns];
}
