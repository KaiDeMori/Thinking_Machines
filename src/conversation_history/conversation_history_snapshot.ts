import { read_all_categories, type Stored_conversation_category } from "../storage/conversation_category_store";
import { read_all_conversations, type Stored_conversation } from "../storage/conversation_store";

// What a history tool evaluates over: every stored conversation and category as read once per call, and the conversation the call comes from, which is never on the shelf. A call from the meeting comes from no conversation, so every stored conversation is a previous one.
export interface Conversation_history_snapshot {
  conversations: readonly Stored_conversation[];
  categories: readonly Stored_conversation_category[];
  active_conversation_id: string | null;
}

export async function read_conversation_history_snapshot(
  active_conversation_id: string | null,
): Promise<Conversation_history_snapshot> {
  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  return { conversations, categories, active_conversation_id };
}

export function previous_conversations_of(snapshot: Conversation_history_snapshot): Stored_conversation[] {
  return snapshot.conversations.filter(
    (conversation) => conversation.conversation_id !== snapshot.active_conversation_id,
  );
}
