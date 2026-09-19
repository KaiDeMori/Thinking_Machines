import { shelf_title_of } from "../conversation_history/shelf";
import { read_categories_for_user } from "../storage/conversation_category_store";
import { read_conversations_for_user } from "../storage/conversation_store";
import { read_current_user_id } from "../storage/user_store";
import { register_otis_console } from "./otis_console";

// One line per conversation of the current user: id, creation time, category, and shelf title, so the shelf state can be read from the console.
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

export function install_conversation_history_console_helper(): void {
  register_otis_console({ list_conversations });
}
