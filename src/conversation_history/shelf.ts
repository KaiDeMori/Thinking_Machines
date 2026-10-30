import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";

export interface Shelf_category_group {
  category: Stored_conversation_category;
  // Oldest first, so a category reads as a timeline and a newly taxonomized conversation lands at its chronological place.
  conversations: Stored_conversation[];
}

export interface Shelf_regions {
  // Category creation order. A category with no conversation in it is left out.
  categories: Shelf_category_group[];
  // Newest first: new things on top, old things sink to the end of the page.
  unshelved: Stored_conversation[];
}

/**
 * Groups the shelf into its two regions, whatever order the inputs arrive in.
 * A conversation whose category_id names none of the given categories counts as unshelved, so nothing is ever hidden.
 */
export function build_shelf_regions(
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
): Shelf_regions {
  const groups = new Map<string, Shelf_category_group>();
  for (const category of [...categories].sort(compare_by_created_at)) {
    groups.set(category.category_id, { category, conversations: [] });
  }
  const unshelved: Stored_conversation[] = [];
  for (const conversation of [...conversations].sort(compare_by_created_at)) {
    const group = conversation.category_id === undefined ? undefined : groups.get(conversation.category_id);
    if (group) {
      group.conversations.push(conversation);
    } else {
      unshelved.push(conversation);
    }
  }
  return {
    categories: [...groups.values()].filter((group) => group.conversations.length > 0),
    unshelved: unshelved.reverse(),
  };
}

// The title once the conversation is taxonomized, else its first prompt line; empty when neither is set.
export function shelf_title_of(conversation: Stored_conversation): string {
  return (conversation.title ?? "").trim() || first_prompt_line_of(conversation);
}

// Generous on purpose: the shelf row cuts the line to its own width and shows the whole of it on hover, so the line only needs a ceiling against a pasted document as the first prompt.
export const max_first_prompt_line_length = 300;

/**
 * The first non-empty line of the conversation's first prompt, collapsed to one line and capped.
 * Derived on demand from the turn that holds the prompt, which is the only place the person's words are kept.
 */
export function first_prompt_line_of(conversation: Stored_conversation): string {
  const collapsed = full_first_prompt_line_of(conversation);
  if (collapsed.length <= max_first_prompt_line_length) return collapsed;
  return collapsed.slice(0, max_first_prompt_line_length).trimEnd() + "…";
}

export function full_first_prompt_line_of(conversation: Stored_conversation): string {
  const first_prompt = conversation.turns.find((turn) => turn.user_prompt.trim().length > 0)?.user_prompt ?? "";
  const first_line =
    first_prompt
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  return first_line.replace(/\s+/g, " ");
}
