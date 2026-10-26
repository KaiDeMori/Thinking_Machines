import {
  normalise_category_name,
  put_category_step,
  rename_category_step,
  type Stored_conversation_category,
} from "../storage/conversation_category_store";
import {
  move_conversations_step,
  taxonomize_conversation_step,
  type Taxonomy_fields,
  type Stored_conversation,
} from "../storage/conversation_store";
import type { Storage_transaction_step } from "../storage/seam/database_seam";
import type { Conversation_history_snapshot } from "./conversation_history_snapshot";

export type Staged_history_write =
  | { kind: "create_category"; category: Stored_conversation_category }
  | { kind: "taxonomize"; conversation_id: string; taxonomy_fields: Taxonomy_fields; taxonomized_at: string }
  | { kind: "move"; conversation_ids: string[]; category_id: string }
  | { kind: "rename_category"; category_id: string; new_name: string };

// A pure overlay of the staged writes of a turn onto a snapshot read before the turn started, so a tool call later in the same turn sees what earlier calls staged. It mirrors the store rules exactly, including the emptied-category rule, so the overlaid snapshot and the snapshot read after the commit agree.
export function apply_staged_history_writes(
  snapshot: Conversation_history_snapshot,
  writes: readonly Staged_history_write[],
): Conversation_history_snapshot {
  let conversations: readonly Stored_conversation[] = snapshot.conversations;
  let categories: readonly Stored_conversation_category[] = snapshot.categories;

  for (const write of writes) {
    switch (write.kind) {
      case "create_category":
        categories = [...categories, write.category];
        break;
      case "taxonomize": {
        const previous_category_ids = new Set<string>();
        conversations = conversations.map((conversation) => {
          if (conversation.conversation_id !== write.conversation_id) return conversation;
          if (conversation.category_id) previous_category_ids.add(conversation.category_id);
          return {
            ...conversation,
            title: write.taxonomy_fields.title,
            summary: write.taxonomy_fields.summary,
            category_id: write.taxonomy_fields.category_id,
            taxonomized_at: write.taxonomized_at,
          };
        });
        categories = categories_after_emptied_rule(categories, conversations, previous_category_ids, write.taxonomy_fields.category_id);
        break;
      }
      case "move": {
        const previous_category_ids = new Set<string>();
        const moved_ids = new Set(write.conversation_ids);
        conversations = conversations.map((conversation) => {
          if (!moved_ids.has(conversation.conversation_id)) return conversation;
          if (conversation.category_id) previous_category_ids.add(conversation.category_id);
          return { ...conversation, category_id: write.category_id };
        });
        categories = categories_after_emptied_rule(categories, conversations, previous_category_ids, write.category_id);
        break;
      }
      case "rename_category": {
        const next_name = normalise_category_name(write.new_name);
        categories = categories.map((category) =>
          category.category_id === write.category_id ? { ...category, name: next_name } : category,
        );
        break;
      }
    }
  }

  return { ...snapshot, conversations, categories };
}

// The emptied-category rule, mirrored from delete_categories_left_empty: the previous categories of the changed conversations, minus the target they moved into, are dropped once no conversation in the snapshot references them any more.
function categories_after_emptied_rule(
  categories: readonly Stored_conversation_category[],
  conversations: readonly Stored_conversation[],
  previous_category_ids: ReadonlySet<string>,
  kept_category_id: string,
): Stored_conversation_category[] {
  const category_ids_to_check = new Set(previous_category_ids);
  category_ids_to_check.delete(kept_category_id);
  if (category_ids_to_check.size === 0) return [...categories];

  const referenced_category_ids = new Set(
    conversations.flatMap((conversation) => (conversation.category_id ? [conversation.category_id] : [])),
  );
  return categories.filter(
    (category) => !category_ids_to_check.has(category.category_id) || referenced_category_ids.has(category.category_id),
  );
}

export function to_storage_step(write: Staged_history_write): Storage_transaction_step {
  switch (write.kind) {
    case "create_category":
      return put_category_step(write.category);
    case "taxonomize":
      return taxonomize_conversation_step(write.conversation_id, write.taxonomy_fields, write.taxonomized_at);
    case "move":
      return move_conversations_step(write.conversation_ids, write.category_id);
    case "rename_category":
      return rename_category_step(write.category_id, write.new_name);
  }
}
