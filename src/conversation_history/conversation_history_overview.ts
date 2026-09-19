import { escape_shown_in_chat_markers } from "../otis/shown_in_chat";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import type { Stored_conversation } from "../storage/conversation_store";
import { format_history_date } from "./history_date";
import { build_shelf_regions, shelf_title_of } from "./shelf";

export const unsorted_heading = "Unsorted";
export const no_previous_conversations_line = "No previous conversations.";
export const no_categories_line = "No categories yet.";
const untitled_placeholder = "(untitled)";

/**
 * The one text rendering of the shelf: every category with its conversations, then the unsorted conversations.
 * The same text serves as the sort proposal's context and as a tool result, so the conversation being sorted or held can be left out.
 */
export function render_conversation_history_overview(
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
  options: { exclude_conversation_id?: string } = {},
): string {
  const listed = conversations.filter(
    (conversation) => conversation.conversation_id !== options.exclude_conversation_id,
  );
  const regions = build_shelf_regions(listed, categories);
  if (regions.categories.length === 0 && regions.unsorted.length === 0) return no_previous_conversations_line;

  const sections: string[] = [];
  if (regions.categories.length === 0) sections.push(no_categories_line);
  for (const group of regions.categories) {
    sections.push(
      [`## ${escape_shown_in_chat_markers(group.category.name)}`, ...group.conversations.map(render_overview_entry)].join("\n"),
    );
  }
  if (regions.unsorted.length > 0) {
    sections.push([`## ${unsorted_heading}`, ...regions.unsorted.map(render_overview_entry)].join("\n"));
  }
  return sections.join("\n\n");
}

// The shelf title with a placeholder for a conversation that has neither a title nor a first prompt line, so every listing line names something.
export function history_title_of(conversation: Stored_conversation): string {
  return shelf_title_of(conversation) || untitled_placeholder;
}

function render_overview_entry(conversation: Stored_conversation): string {
  const lines = [
    `- [${format_history_date(conversation.created_at)}] ${escape_shown_in_chat_markers(history_title_of(conversation))} (conversation_id: ${conversation.conversation_id})`,
  ];
  const summary = (conversation.summary ?? "").trim();
  if (summary) lines.push(`  ${escape_shown_in_chat_markers(summary)}`);
  return lines.join("\n");
}
