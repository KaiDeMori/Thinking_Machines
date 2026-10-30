import "../styles/home.css";
import type { Navigate } from "../app_router";
import {
  library_sort_directions,
  library_sort_keys,
  resolve_library_sort_direction,
  resolve_library_sort_key,
  type Library_sort,
  type Library_sort_direction,
  type Library_sort_key,
} from "../conversation_history/library_sort";
import { shelf_title_of, sort_library, sort_moment_of } from "../conversation_history/shelf";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { read_all_categories } from "../storage/conversation_category_store";
import { delete_conversation, read_all_conversations, type Stored_conversation } from "../storage/conversation_store";
import { read_folded_categories, set_category_folded } from "../storage/folded_categories_store";
import {
  read_cache_clock_face,
  read_library_sort,
  read_unshelved_folded,
  write_library_sort,
  write_unshelved_folded,
} from "../storage/preference_store";
import { set_active_conversation_id } from "../storage/active_conversation_id_store";
import { create_cache_clock } from "../ui/cache_clock";
import { create_cache_clock_face } from "../ui/cache_clock_faces";
import { create_dropdown } from "../ui/dropdown";
import { create_keep_warm_sign } from "../ui/keep_warm_sign";
import { create_steady_label } from "../ui/steady_label";

interface Shelf_row_context {
  text: UI_strings;
  navigate: Navigate;
  // The row's date is the moment the library sorts by, so the column reads as the order it shows.
  sort: Library_sort;
  on_conversation_deleted: () => void;
}

// One shelf on the page: its header and its rows, folded or open.
interface Shelf_group {
  elements: HTMLElement[];
  is_folded(): boolean;
  set_folded(folded: boolean): void;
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

  const library_heading = document.createElement("h2");
  library_heading.textContent = text.home.previous_conversations_heading;

  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  const sort = read_library_sort();
  const shelves = sort_library(conversations, categories, sort);
  const folded_category_ids = read_folded_categories();
  const unshelved_folded = read_unshelved_folded();
  const rerender = (): void => render_home_page(mount_point, navigate);
  const row_context: Shelf_row_context = { text, navigate, sort, on_conversation_deleted: rerender };

  // The fold control says what it will do: fold while any shelf is open, unfold once every shelf is folded.
  const groups: Shelf_group[] = [];
  const all_folded = (): boolean => groups.every((group) => group.is_folded());
  const fold_all_label = create_steady_label([text.home.fold_all, text.home.unfold_all]);
  const show_fold_all_label = (): void => fold_all_label.show(all_folded() ? text.home.unfold_all : text.home.fold_all);
  const set_all_folded = (folded: boolean): void => {
    for (const group of groups) group.set_folded(folded);
    show_fold_all_label();
  };
  const fold_all_button = document.createElement("button");
  fold_all_button.type = "button";
  fold_all_button.className = "home-library__fold-all";
  fold_all_button.append(fold_all_label.element);
  fold_all_button.addEventListener("click", () => set_all_folded(!all_folded()));

  const shelf_container = document.createElement("div");
  shelf_container.className = "home-shelf";
  for (const shelf of shelves) {
    const category = shelf.category;
    const group = build_shelf_group({
      name: category === null ? text.home.unshelved_heading : category.name,
      conversations: shelf.conversations,
      folded: category === null ? unshelved_folded : folded_category_ids.includes(category.category_id),
      remember_folded: (folded) =>
        category === null ? write_unshelved_folded(folded) : set_category_folded(category.category_id, folded),
      on_toggled: show_fold_all_label,
      fold_all: set_all_folded,
      context: row_context,
    });
    groups.push(group);
    shelf_container.append(...group.elements);
  }
  show_fold_all_label();

  const library_head = document.createElement("div");
  library_head.className = "home-library-head";
  library_head.append(library_heading, fold_all_button);

  const sort_sentence = build_sort_sentence(text, sort, (next_sort) => {
    write_library_sort(next_sort);
    rerender();
  });

  // An empty library has nothing to sort or to fold, so the heading stands alone until the first conversation.
  fold_all_button.hidden = groups.length === 0;
  sort_sentence.hidden = groups.length === 0;

  // The header keeps the reading column while the shelf below it goes wide; the library head and the sentence belong to the shelf and share its left edge.
  const header = document.createElement("div");
  header.className = "home-header";
  header.append(page_heading, start_new_conversation_button);

  mount_point.append(header, library_head, sort_sentence, shelf_container);
}

// "Sorted by [key] [direction]": a sentence whose two words are the dropdowns, each as wide as its widest entry.
function build_sort_sentence(
  text: UI_strings,
  sort: Library_sort,
  on_change: (sort: Library_sort) => void,
): HTMLDivElement {
  const sentence = document.createElement("div");
  sentence.className = "home-library-sort";
  const lead = document.createElement("span");
  lead.textContent = text.home.sorted_by;

  const key_dropdown = create_dropdown({
    title: text.home.sort_key_title,
    steady_width: true,
    on_select: (value) => {
      const key = resolve_library_sort_key(value);
      if (key) on_change({ ...sort, key });
    },
  });
  key_dropdown.render(
    library_sort_keys.map((key) => ({ value: key, label: sort_key_label(text, key) })),
    sort.key,
  );

  const direction_dropdown = create_dropdown({
    title: text.home.sort_direction_title,
    steady_width: true,
    on_select: (value) => {
      const direction = resolve_library_sort_direction(value);
      if (direction) on_change({ ...sort, direction });
    },
  });
  direction_dropdown.render(
    library_sort_directions.map((direction) => ({ value: direction, label: sort_direction_label(text, direction) })),
    sort.direction,
  );

  sentence.append(lead, key_dropdown.element, direction_dropdown.element);
  return sentence;
}

function sort_key_label(text: UI_strings, key: Library_sort_key): string {
  return key === "last_turn" ? text.home.sort_key_last_turn : text.home.sort_key_start;
}

function sort_direction_label(text: UI_strings, direction: Library_sort_direction): string {
  return direction === "newest_first" ? text.home.sort_newest_first : text.home.sort_oldest_first;
}

/**
 * The header and the shelf's rows as siblings, so every row of every shelf is a child of the one
 * shelf grid and shares its date column. Folding takes the rows out of that grid; the header carries
 * the folded state, which drives its marker and its count.
 */
function build_shelf_group(parts: {
  name: string;
  conversations: readonly Stored_conversation[];
  folded: boolean;
  remember_folded: (folded: boolean) => void;
  on_toggled: () => void;
  fold_all: (folded: boolean) => void;
  context: Shelf_row_context;
}): Shelf_group {
  const header = document.createElement("button");
  header.type = "button";
  header.className = "home-shelf__category-name";

  const marker = document.createElement("span");
  marker.className = "home-shelf__category-marker";
  marker.textContent = "▾";
  const name = document.createElement("span");
  name.textContent = parts.name;
  const count = document.createElement("span");
  count.className = "home-shelf__count";
  count.textContent = `(${parts.conversations.length})`;
  header.append(marker, " ", name, " ", count);

  const rows = parts.conversations.map((conversation) => build_shelf_row(conversation, parts.context));
  const is_folded = (): boolean => header.hasAttribute("data-folded");
  const apply_folded = (folded: boolean): void => {
    header.toggleAttribute("data-folded", folded);
    for (const row of rows) row.hidden = folded;
  };
  apply_folded(parts.folded);
  const set_folded = (folded: boolean): void => {
    apply_folded(folded);
    parts.remember_folded(folded);
  };

  // A click folds or opens this shelf; with Alt held, it does the same to every shelf.
  header.addEventListener("click", (event) => {
    const now_folded = !is_folded();
    if (event.altKey) {
      parts.fold_all(now_folded);
      return;
    }
    set_folded(now_folded);
    parts.on_toggled();
  });

  return { elements: [header, ...rows], is_folded, set_folded };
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
  date.textContent = text.home.shelf_date(new Date(sort_moment_of(conversation, context.sort.key)));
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
