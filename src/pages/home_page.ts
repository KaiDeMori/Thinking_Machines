import "../styles/home.css";
import type { Navigate } from "../app_router";
import {
  build_shelf_regions,
  shelf_title_of,
  type Shelf_category_group,
} from "../conversation_history/shelf";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { read_all_categories } from "../storage/conversation_category_store";
import { delete_conversation, read_all_conversations, type Stored_conversation } from "../storage/conversation_store";
import { read_folded_categories, set_category_folded } from "../storage/folded_categories_store";
import { read_cache_clock_face } from "../storage/preference_store";
import { set_active_conversation_id } from "../storage/active_conversation_id_store";
import { create_cache_clock } from "../ui/cache_clock";
import { create_cache_clock_face } from "../ui/cache_clock_faces";
import { create_keep_warm_sign } from "../ui/keep_warm_sign";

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
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.home.page_heading;

  const start_new_conversation_button = document.createElement("button");
  start_new_conversation_button.type = "button";
  start_new_conversation_button.textContent = text.home.start_new_conversation;
  start_new_conversation_button.addEventListener("click", () => navigate({ name: "conversation_start" }));

  const shelf_heading = document.createElement("h2");
  shelf_heading.textContent = text.home.previous_conversations_heading;

  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  const regions = build_shelf_regions(conversations, categories);
  const folded_category_ids = read_folded_categories();
  const row_context: Shelf_row_context = {
    text,
    navigate,
    on_conversation_deleted: () => render_home_page(mount_point, navigate),
  };

  const shelf_container = document.createElement("div");
  shelf_container.className = "home-shelf";
  for (const group of regions.categories) {
    const folded = folded_category_ids.includes(group.category.category_id);
    shelf_container.append(...build_category_group(group, folded, row_context));
  }
  if (regions.unshelved.length > 0) {
    const unshelved_heading = document.createElement("h3");
    unshelved_heading.className = "home-shelf__unshelved-heading";
    unshelved_heading.textContent = text.home.unshelved_heading;
    shelf_container.append(unshelved_heading);
    for (const conversation of regions.unshelved) {
      shelf_container.append(build_shelf_row(conversation, row_context));
    }
  }

  // The header keeps the reading column while the shelf below it goes wide; the shelf heading belongs to the shelf and shares its left edge.
  const header = document.createElement("div");
  header.className = "home-header";
  header.append(page_heading, start_new_conversation_button);

  mount_point.append(header, shelf_heading, shelf_container);
}

/**
 * The header and the group's rows as siblings, so every row of every category is a child of the one
 * shelf grid and shares its date column. Folding takes the rows out of that grid; the header carries
 * the folded state, which drives its marker and its count.
 */
function build_category_group(
  group: Shelf_category_group,
  folded: boolean,
  context: Shelf_row_context,
): HTMLElement[] {
  const header = document.createElement("button");
  header.type = "button";
  header.className = "home-shelf__category-name";

  const marker = document.createElement("span");
  marker.className = "home-shelf__category-marker";
  marker.textContent = "▾";
  const name = document.createElement("span");
  name.textContent = group.category.name;
  const count = document.createElement("span");
  count.className = "home-shelf__count";
  count.textContent = `(${group.conversations.length})`;
  header.append(marker, " ", name, " ", count);

  const rows = group.conversations.map((conversation) => build_shelf_row(conversation, context));
  const apply_folded = (now_folded: boolean): void => {
    header.toggleAttribute("data-folded", now_folded);
    for (const row of rows) row.hidden = now_folded;
  };
  apply_folded(folded);

  header.addEventListener("click", () => {
    const now_folded = !header.hasAttribute("data-folded");
    apply_folded(now_folded);
    set_category_folded(group.category.category_id, now_folded);
  });

  return [header, ...rows];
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
  // The cache clock, an expert element, after the title: the same clock and face as the conversation page, present while the conversation is still warm, so a person sees which conversation is cheap to continue before opening one.
  const cache_clock = create_cache_clock(
    () => conversation.conversation_id,
    create_cache_clock_face(read_cache_clock_face(), text.prompt_box.cache_clock_title, text.prompt_box.cache_remaining),
  );
  const clock_cell = document.createElement("span");
  clock_cell.className = "home-shelf__clock";
  clock_cell.append(
    cache_clock.element,
    create_keep_warm_sign(() => conversation.conversation_id, text.prompt_box.keep_warm_sign_title).element,
  );
  entry_button.append(date, title_element, clock_cell);
  entry_button.addEventListener("click", () => {
    set_active_conversation_id(conversation.conversation_id);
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
