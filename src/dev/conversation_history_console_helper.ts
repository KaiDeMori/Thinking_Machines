import { shelf_title_of } from "../conversation_history/shelf";
import {
  create_category,
  find_category_by_name,
  read_categories_for_user,
} from "../storage/conversation_category_store";
import {
  read_conversations_for_user,
  sort_conversation,
  type Stored_conversation,
} from "../storage/conversation_store";
import { read_current_user_id } from "../storage/user_store";
import { register_otis_console } from "./otis_console";

/**
 * Console access to the conversation history of the current user: a listing to pick a conversation from, and a sort that files it into a named category, creating the category when the name is new.
 * The conversation is picked by the start of its id or by a case-insensitive fragment of its shelf title.
 */

async function list_conversations(): Promise<void> {
  const user_id = read_current_user_id();
  if (!user_id) {
    console.log("No current user.");
    return;
  }
  const [conversations, categories] = await Promise.all([
    read_conversations_for_user(user_id),
    read_categories_for_user(user_id),
  ]);
  if (conversations.length === 0) {
    console.log("No conversations stored yet.");
    return;
  }
  const category_name_by_id = new Map(categories.map((category) => [category.category_id, category.name]));
  const lines = conversations.map((conversation) => {
    const category = conversation.category_id ? category_name_by_id.get(conversation.category_id) ?? "?" : "unsorted";
    return `${conversation.conversation_id}  ${conversation.created_at}  [${category}]  ${shelf_title_of(conversation)}`;
  });
  console.log(lines.join("\n"));
}

async function sort_conversation_into(
  conversation_match: string,
  category_name: string,
  title?: string,
  summary = "",
): Promise<void> {
  const user_id = read_current_user_id();
  if (!user_id) {
    console.log("No current user.");
    return;
  }
  const [conversations, categories] = await Promise.all([
    read_conversations_for_user(user_id),
    read_categories_for_user(user_id),
  ]);
  const conversation = find_conversation(conversations, conversation_match);
  if (!conversation) {
    console.log(`No conversation matches "${conversation_match}".`);
    return;
  }
  const category = find_category_by_name(categories, category_name) ?? (await create_category(user_id, category_name));
  await sort_conversation(conversation.conversation_id, {
    title: title ?? shelf_title_of(conversation),
    summary,
    category_id: category.category_id,
  });
  console.log(`Sorted "${shelf_title_of(conversation)}" into ${category.name}.`);
}

function find_conversation(conversations: Stored_conversation[], match: string): Stored_conversation | undefined {
  const wanted = match.trim().toLowerCase();
  if (!wanted) return undefined;
  return (
    conversations.find((conversation) => conversation.conversation_id.startsWith(match)) ??
    conversations.find((conversation) => shelf_title_of(conversation).toLowerCase().includes(wanted))
  );
}

export function install_conversation_history_console_helper(): void {
  register_otis_console({ list_conversations, sort_conversation_into });
}
