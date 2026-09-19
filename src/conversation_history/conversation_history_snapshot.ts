import { read_categories_for_user, type Stored_conversation_category } from "../storage/conversation_category_store";
import { read_conversations_for_user, type Stored_conversation } from "../storage/conversation_store";

// What a history tool evaluates over: the user's conversations and categories as read once per call, and the conversation the call comes from, which is never on the shelf.
export interface Conversation_history_snapshot {
  conversations: readonly Stored_conversation[];
  categories: readonly Stored_conversation_category[];
  active_conversation_id: string;
}

export async function read_conversation_history_snapshot(
  user_id: string,
  active_conversation_id: string,
): Promise<Conversation_history_snapshot> {
  const [conversations, categories] = await Promise.all([
    read_conversations_for_user(user_id),
    read_categories_for_user(user_id),
  ]);
  return { conversations, categories, active_conversation_id };
}

export function previous_conversations_of(snapshot: Conversation_history_snapshot): Stored_conversation[] {
  return snapshot.conversations.filter(
    (conversation) => conversation.conversation_id !== snapshot.active_conversation_id,
  );
}
