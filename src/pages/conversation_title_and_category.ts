import "../styles/conversation_title_and_category.css";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_categories_for_user } from "../storage/conversation_category_store";
import type { Stored_conversation } from "../storage/conversation_store";

export interface Conversation_title_and_category {
  element: HTMLElement;
  show_title_and_category: (conversation: Stored_conversation) => Promise<void>;
}

export function create_conversation_title_and_category(): Conversation_title_and_category {
  const element = document.createElement("div");
  element.className = "conversation-title-and-category";

  const title_element = document.createElement("p");
  title_element.className = "conversation-title";

  const category_element = document.createElement("p");
  category_element.className = "conversation-category";

  element.append(category_element, title_element);

  async function show_title_and_category(conversation: Stored_conversation): Promise<void> {
    const title = conversation.title?.trim() ?? "";
    const category =
      conversation.category_id === undefined
        ? undefined
        : (await read_categories_for_user(conversation.user_id)).find(
            (candidate) => candidate.category_id === conversation.category_id,
          );

    const text = current_UI_strings();
    // A category_id that names no category of the user counts as unsorted, the rule the shelf applies, so the line never stays empty.
    const category_name = category ? category.name : text.home.unsorted_heading;

    // Each line cuts a long text with an ellipsis; the tooltip names the line and carries the whole of its text beneath.
    category_element.textContent = category_name;
    category_element.title = `${text.sort_dialog.category_label}\n${category_name}`;
    title_element.textContent = title;
    title_element.title = `${text.sort_dialog.title_label}\n${title}`;
    title_element.hidden = title === "";
  }

  return { element, show_title_and_category };
}
