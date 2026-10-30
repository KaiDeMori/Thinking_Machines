import { escape_on_screen_markers } from "../otis/on_screen";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import type { Stored_conversation } from "../storage/conversation_store";
import { cap_text, type Capped_text } from "./capped_text";
import { format_history_date } from "./history_date";
import {
  build_shelf_regions,
  full_first_prompt_line_of,
  max_first_prompt_line_length,
  shelf_title_of,
} from "./shelf";

export const unshelved_heading = "Unshelved";
export const no_previous_conversations_line = "No previous conversations.";
export const no_categories_line = "No categories yet.";
const untitled_placeholder = "(untitled)";

/**
 * The one text rendering of the shelf: every category with its conversations, then the unshelved conversations.
 * The same text serves as the taxonomy proposal's context and as a tool result, so the conversation being taxonomized or held can be left out.
 * render_title returns the title segment of an entry, already escaped; the default is the plain shelf title.
 */
export function render_conversation_history_overview(
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
  options: {
    exclude_conversation_id?: string;
    render_title?: (conversation: Stored_conversation) => string;
  } = {},
): string {
  const listed = conversations.filter(
    (conversation) => conversation.conversation_id !== options.exclude_conversation_id,
  );
  const regions = build_shelf_regions(listed, categories);
  if (regions.categories.length === 0 && regions.unshelved.length === 0) return no_previous_conversations_line;

  const render_title = options.render_title ?? render_plain_title;
  const render_entry = (conversation: Stored_conversation) => render_overview_entry(conversation, render_title);
  const sections: string[] = [];
  if (regions.categories.length === 0) sections.push(no_categories_line);
  for (const group of regions.categories) {
    sections.push(
      [`## ${escape_on_screen_markers(group.category.name)}`, ...group.conversations.map(render_entry)].join("\n"),
    );
  }
  if (regions.unshelved.length > 0) {
    sections.push([`## ${unshelved_heading}`, ...regions.unshelved.map(render_entry)].join("\n"));
  }
  return sections.join("\n\n");
}

// The shelf title with a placeholder for a conversation that has neither a title nor a first prompt line, so every listing line names something.
export function history_title_of(conversation: Stored_conversation): string {
  return shelf_title_of(conversation) || untitled_placeholder;
}

// The history title as Otis's read tools see it: a taxonomized conversation's title is always whole, and the first prompt line that stands in for a missing title is capped unless uncapped is set.
export function resolve_history_title(conversation: Stored_conversation, uncapped: boolean): Capped_text {
  const stored_title = (conversation.title ?? "").trim();
  if (stored_title) return { kind: "whole", text: stored_title };
  const first_line = full_first_prompt_line_of(conversation);
  if (!first_line) return { kind: "whole", text: untitled_placeholder };
  return cap_text(first_line, uncapped ? null : max_first_prompt_line_length);
}

function render_plain_title(conversation: Stored_conversation): string {
  return escape_on_screen_markers(history_title_of(conversation));
}

function render_overview_entry(
  conversation: Stored_conversation,
  render_title: (conversation: Stored_conversation) => string,
): string {
  const lines = [
    `- [${format_history_date(conversation.created_at)}] ${render_title(conversation)} (conversation_id: ${conversation.conversation_id})`,
  ];
  const summary = (conversation.summary ?? "").trim();
  if (summary) lines.push(`  ${escape_on_screen_markers(summary)}`);
  return lines.join("\n");
}
