import "../styles/home.css";
import type { Navigate } from "../app_router";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { set_active_conversation_pointer } from "../storage/session_state_store";
import {
  read_conversations_for_user,
  type Stored_conversation,
} from "../storage/conversation_store";
import { read_current_user } from "../storage/user_store";

export function render_home_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void render_home(mount_point, navigate);
}

async function render_home(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "onboarding", step: "language" });
    return;
  }

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.home.page_heading;

  const start_new_conversation_button = document.createElement("button");
  start_new_conversation_button.type = "button";
  start_new_conversation_button.textContent = text.home.start_new_conversation;
  start_new_conversation_button.addEventListener("click", () => navigate({ name: "conversation_start" }));

  const shelf_heading = document.createElement("h2");
  shelf_heading.textContent = text.home.previous_conversations_heading;

  const shelf_container = document.createElement("div");
  shelf_container.className = "home-shelf";
  // The store reads in creation order; the shelf shows the newest first.
  const conversations = (await read_conversations_for_user(current_user.user_id)).reverse();
  for (const conversation of conversations) {
    shelf_container.append(build_shelf_entry(conversation, text, navigate));
  }

  // The header keeps the reading column while the shelf below it goes wide; the shelf heading belongs to the shelf and shares its left edge.
  const header = document.createElement("div");
  header.className = "home-header";
  header.append(page_heading, start_new_conversation_button);

  mount_point.append(header, shelf_heading, shelf_container);
}

function build_shelf_entry(conversation: Stored_conversation, text: UI_strings, navigate: Navigate): HTMLButtonElement {
  const entry_button = document.createElement("button");
  entry_button.type = "button";
  entry_button.className = "home-shelf__entry";
  const title = shelf_title_for(conversation, text);
  // The row cuts a long title with an ellipsis; the tooltip carries the whole of it.
  entry_button.title = title;
  const date = document.createElement("span");
  date.className = "home-shelf__date";
  date.textContent = text.home.shelf_date(new Date(conversation.created_at));
  const title_element = document.createElement("span");
  title_element.className = "home-shelf__title";
  title_element.textContent = title;
  entry_button.append(date, title_element);
  entry_button.addEventListener("click", () => {
    set_active_conversation_pointer(conversation.conversation_id);
    navigate({ name: "conversation" });
  });
  return entry_button;
}

function shelf_title_for(conversation: Stored_conversation, text: UI_strings): string {
  const title = conversation.first_prompt_line.trim();
  if (title) return title;
  const intent = find_intent_by_id(conversation.intent_id);
  return intent ? text.conversation_start.intent_questions[intent.intent_id] : text.home.untitled_conversation;
}
