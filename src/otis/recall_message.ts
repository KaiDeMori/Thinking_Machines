import type { Message_param } from "../anthropic/anthropic_types";
import { person_information_heading } from "../storage/person_information_store";
import type { Otis_user_context } from "./otis_user_context";
import { escape_shown_in_chat_markers } from "./shown_in_chat";

const empty_state_placeholder = "(empty — nothing written here yet)";

const person_notes_tag = "my_notes_on_this_person";

// Rendered fresh from the stores at request-composition time, appended only when it changed, and then stored inside that turn's transcript, so the conversation stays append-only.
export function render_recall_message(user_context: Otis_user_context): Message_param | null {
  const page_titles = user_context.notebook_page_titles ?? [];
  if (user_context.person_information === null && page_titles.length === 0) return null;

  const content = [
    render_tag_section(person_notes_tag, render_person_section(user_context.person_information)),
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

// A recall message is assistant-voiced with string content that opens with the person-notes tag. A user message can never match (role), and an Otis reply can never match (its content is a block array), so nothing the person or the model writes is mistaken for one.
export function is_recall_message(message: Message_param): boolean {
  return (
    message.role === "assistant" &&
    typeof message.content === "string" &&
    message.content.startsWith(`<${person_notes_tag}>`)
  );
}

// Returns the rendered recall when it must travel with this turn, and null when the transcript already ends its recall history with the same content.
export function recall_message_to_append(
  rendered_recall_message: Message_param | null,
  replayed_turns: Message_param[],
): Message_param | null {
  if (!rendered_recall_message) return null;
  const last_recall_message = [...replayed_turns].reverse().find(is_recall_message);
  if (last_recall_message && last_recall_message.content === rendered_recall_message.content) return null;
  return rendered_recall_message;
}

export function place_recall_message(
  conversation_opening: Message_param[],
  replayed_turns: Message_param[],
  recall_message_to_append: Message_param | null,
): Message_param[] {
  if (!recall_message_to_append) return [...conversation_opening, ...replayed_turns];
  return [...conversation_opening, ...replayed_turns, recall_message_to_append];
}
