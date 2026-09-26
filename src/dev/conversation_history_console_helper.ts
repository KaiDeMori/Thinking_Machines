import { shelf_title_of } from "../conversation_history/shelf";
import { read_all_categories } from "../storage/conversation_category_store";
import { read_all_conversations } from "../storage/conversation_store";
import { read_current_user_id } from "../storage/user_store";
import { register_otis_console } from "./otis_console";

// One line per stored conversation: id, creation time, category, and shelf title, so the shelf state can be read from the console.
async function list_conversations(): Promise<void> {
  if (!read_current_user_id()) {
    console.log("No current user.");
    return;
  }
  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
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
