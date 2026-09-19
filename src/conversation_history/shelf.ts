import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";

export interface Shelf_category_group {
  category: Stored_conversation_category;
  // Oldest first, so a category reads as a timeline and a newly sorted conversation lands at its chronological place.
  conversations: Stored_conversation[];
}

export interface Shelf_regions {
  // Category creation order. A category with no conversation in it is left out.
  categories: Shelf_category_group[];
  // Newest first: new things on top, old things sink to the end of the page.
  unsorted: Stored_conversation[];
}

/**
 * Groups the shelf into its two regions, whatever order the inputs arrive in.
 * A conversation whose category_id names no category of the user counts as unsorted, so nothing is ever hidden.
 */
export function build_shelf_regions(
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
): Shelf_regions {
  const groups = new Map<string, Shelf_category_group>();
  for (const category of [...categories].sort(compare_by_created_at)) {
    groups.set(category.category_id, { category, conversations: [] });
  }
  const unsorted: Stored_conversation[] = [];
  for (const conversation of [...conversations].sort(compare_by_created_at)) {
    const group = conversation.category_id === undefined ? undefined : groups.get(conversation.category_id);
    if (group) {
      group.conversations.push(conversation);
    } else {
      unsorted.push(conversation);
    }
  }
  return {
    categories: [...groups.values()].filter((group) => group.conversations.length > 0),
    unsorted: unsorted.reverse(),
  };
}

// The title once the conversation is sorted, else its first prompt line; empty when neither is set.
export function shelf_title_of(conversation: Stored_conversation): string {
  return (conversation.title ?? "").trim() || conversation.first_prompt_line.trim();
}
