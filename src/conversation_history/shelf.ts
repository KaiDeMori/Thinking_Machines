import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";
import type { Library_sort, Library_sort_key } from "./library_sort";

export interface Shelf_category_group {
  category: Stored_conversation_category;
  // Oldest first, so a category reads as a timeline to Otis.
  conversations: Stored_conversation[];
}

export interface Shelf_regions {
  // Category creation order. A category with no conversation in it is left out.
  categories: Shelf_category_group[];
  // Newest first.
  unshelved: Stored_conversation[];
}

/**
 * Groups the shelf into its two regions, whatever order the inputs arrive in: the order Otis's history overview promises in its tool description.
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

export interface Library_shelf {
  // The conversations with no shelf yet make one shelf among the others, the one without a category.
  category: Stored_conversation_category | null;
  conversations: Stored_conversation[];
}

/**
 * The moment a conversation sorts by. A conversation without a turn has no last turn, so its start stands for it.
 */
export function sort_moment_of(conversation: Stored_conversation, key: Library_sort_key): string {
  if (key === "start") return conversation.created_at;
  const last_turn = conversation.turns[conversation.turns.length - 1];
  return last_turn === undefined ? conversation.created_at : last_turn.created_at;
}

/**
 * The library in reading order: the conversations sorted inside each shelf, and each shelf placed by its first conversation.
 * A conversation whose category_id names none of the given categories has no shelf yet, so nothing is ever hidden.
 * A category with no conversation in it is left out.
 */
export function sort_library(
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
  sort: Library_sort,
): Library_shelf[] {
  const sign = sort.direction === "newest_first" ? -1 : 1;
  const compare = (first: Stored_conversation, second: Stored_conversation): number =>
    sign * compare_moments(sort_moment_of(first, sort.key), sort_moment_of(second, sort.key));

  const shelves = new Map<string, Library_shelf>();
  for (const category of categories) {
    shelves.set(category.category_id, { category, conversations: [] });
  }
  const no_shelf_yet: Library_shelf = { category: null, conversations: [] };
  for (const conversation of conversations) {
    const shelf = conversation.category_id === undefined ? undefined : shelves.get(conversation.category_id);
    (shelf ?? no_shelf_yet).conversations.push(conversation);
  }
  return [...shelves.values(), no_shelf_yet]
    .filter((shelf) => shelf.conversations.length > 0)
    .map((shelf) => ({ ...shelf, conversations: [...shelf.conversations].sort(compare) }))
    .sort((first, second) => compare(first.conversations[0]!, second.conversations[0]!));
}

// The moments are ISO 8601 strings in UTC, so their text order is their time order.
function compare_moments(first: string, second: string): number {
  if (first < second) return -1;
  if (first > second) return 1;
  return 0;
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
