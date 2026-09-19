import "../styles/home.css";
import type { Navigate } from "../app_router";
import {
  build_shelf_regions,
  shelf_title_of,
  type Shelf_category_group,
} from "../conversation_history/shelf";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { read_categories_for_user } from "../storage/conversation_category_store";
import {
  delete_conversation,
  read_conversations_for_user,
  type Stored_conversation,
} from "../storage/conversation_store";
import {
  read_folded_category_ids,
  set_active_conversation_pointer,
  set_category_folded,
} from "../storage/session_state_store";
import { read_current_user } from "../storage/user_store";

interface Shelf_row_context {
  text: UI_strings;
  navigate: Navigate;
  on_conversation_deleted: () => void;
}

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

  const [conversations, categories] = await Promise.all([
    read_conversations_for_user(current_user.user_id),
    read_categories_for_user(current_user.user_id),
  ]);
  const regions = build_shelf_regions(conversations, categories);
  const folded_category_ids = read_folded_category_ids();
  const row_context: Shelf_row_context = {
    text,
    navigate,
    on_conversation_deleted: () => render_home_page(mount_point, navigate),
  };

  const shelf_container = document.createElement("div");
  shelf_container.className = "home-shelf";
  for (const group of regions.categories) {
    const folded = folded_category_ids.includes(group.category.category_id);
    shelf_container.append(build_category_group(group, folded, row_context));
  }
  if (regions.unsorted.length > 0) {
    const unsorted_heading = document.createElement("h3");
    unsorted_heading.className = "home-shelf__unsorted-heading";
    unsorted_heading.textContent = text.home.unsorted_heading;
    shelf_container.append(unsorted_heading);
    for (const conversation of regions.unsorted) {
      shelf_container.append(build_shelf_row(conversation, row_context));
    }
  }

  // The header keeps the reading column while the shelf below it goes wide; the shelf heading belongs to the shelf and shares its left edge.
  const header = document.createElement("div");
  header.className = "home-header";
  header.append(page_heading, start_new_conversation_button);

  mount_point.append(header, shelf_heading, shelf_container);
  share_date_column_width(
    shelf_container,
    conversations.map((conversation) => text.home.shelf_date(new Date(conversation.created_at))),
  );
}

function build_category_group(
  group: Shelf_category_group,
  folded: boolean,
  context: Shelf_row_context,
): HTMLDetailsElement {
  const details = document.createElement("details");
  details.className = "home-shelf__category";
  details.open = !folded;

  const summary = document.createElement("summary");
  summary.className = "home-shelf__category-name";
  const name = document.createElement("span");
  name.textContent = group.category.name;
  const count = document.createElement("span");
  count.className = "home-shelf__count";
  count.textContent = `(${group.conversations.length})`;
  summary.append(name, " ", count);
  details.append(summary);

  for (const conversation of group.conversations) {
    details.append(build_shelf_row(conversation, context));
  }

  // The browser also fires toggle for the open state set above, so only a real change is written.
  let known_folded = folded;
  details.addEventListener("toggle", () => {
    const now_folded = !details.open;
    if (now_folded === known_folded) return;
    known_folded = now_folded;
    set_category_folded(group.category.category_id, now_folded);
  });
  return details;
}

// A button cannot nest a button, so the delete control is the row button's sibling in the row's third column.
function build_shelf_row(conversation: Stored_conversation, context: Shelf_row_context): HTMLDivElement {
  const { text, navigate } = context;
  const row = document.createElement("div");
  row.className = "home-shelf__row";
  const title = shelf_title_for(conversation, text);

  const entry_button = document.createElement("button");
  entry_button.type = "button";
  entry_button.className = "home-shelf__entry";
  // The row cuts a long title with an ellipsis; the tooltip carries the whole of it and the summary beneath.
  const summary = (conversation.summary ?? "").trim();
  entry_button.title = summary ? `${title}\n${summary}` : title;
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

  const delete_button = document.createElement("button");
  delete_button.type = "button";
  delete_button.className = "home-shelf__delete";
  delete_button.textContent = "×";
  delete_button.title = text.home.delete_conversation;
  delete_button.addEventListener("click", async () => {
    if (!confirm(text.home.confirm_delete_conversation(title))) return;
    await delete_conversation(conversation.conversation_id);
    context.on_conversation_deleted();
  });

  row.append(entry_button, delete_button);
  return row;
}

function shelf_title_for(conversation: Stored_conversation, text: UI_strings): string {
  const title = shelf_title_of(conversation);
  if (title) return title;
  const intent = find_intent_by_id(conversation.intent_id);
  return intent ? text.conversation_start.intent_questions[intent.intent_id] : text.home.untitled_conversation;
}

/**
 * A subgrid cannot cross the details boundary, so every row is its own grid and the date column's width is measured once, from the widest formatted date, and shared through a custom property on the shelf.
 * Measured after the shelf is in the document, so the probe carries the page's font; where nothing is laid out the property stays unset and each row falls back to its own date width.
 */
function share_date_column_width(shelf: HTMLElement, formatted_dates: string[]): void {
  const probe = document.createElement("div");
  probe.className = "home-shelf__date-probe";
  for (const formatted of new Set(formatted_dates)) {
    const sample = document.createElement("span");
    sample.className = "home-shelf__date";
    sample.textContent = formatted;
    probe.append(sample);
  }
  shelf.append(probe);
  let widest = 0;
  for (const sample of Array.from(probe.children)) {
    widest = Math.max(widest, sample.getBoundingClientRect().width);
  }
  probe.remove();
  if (widest > 0) shelf.style.setProperty("--home-shelf-date-width", `${widest}px`);
}
