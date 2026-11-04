import "../styles/theme_tokens.css";
import "../styles/app.css";
import "../styles/fixed_actions.css";
import configuration_icon from "../../assets/icons/configuration.svg?raw";
import library_icon from "../../assets/icons/library.svg?raw";
import next_page_icon from "../../assets/icons/next_page.svg?raw";
import previous_page_icon from "../../assets/icons/previous_page.svg?raw";
import taxonomized_icon from "../../assets/icons/taxonomy_taxonomized.svg?raw";
import unplaced_icon from "../../assets/icons/taxonomy_unplaced.svg?raw";

import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { create_prompt_box } from "../pages/prompt_box";
import { default_theme_id, theme_ids } from "../theme/theme_catalog";
import { create_dropdown } from "../ui/dropdown";
import { fill_glyph_button } from "../ui/fixed_actions";
import { context_window_bar_state_of, create_context_window_bar } from "../ui/context_window_bar";
import { create_page_selector, type Page_pagemark } from "../ui/page_selector";
import { pagemark_looks, render_pagemark } from "../ui/pagemark";
import { build_pagemark_dialog_card, open_pagemark_dialog, type Pagemark_dialog_text } from "../ui/pagemark_dialog";

/**
 * The controls gallery, a dev page: the small controls of the app, each in every theme, with expert
 * on, and nothing else around them. Open it on the dev server at `src/dev/controls_gallery.html`,
 * save a stylesheet, see it. Dev Otis, with its onboarding and its key, is for the click-through at
 * the end, not for the look of a dropdown.
 */
register_bundled_fonts();
apply_font();
document.documentElement.dataset.expert = "";
document.documentElement.dataset.theme = default_theme_id;

const controls = document.getElementById("gallery_controls");
const sections = document.getElementById("gallery_sections");
if (!controls || !sections) throw new Error("The gallery page is missing its mount points.");

for (const theme_id of theme_ids) {
  const theme_button = document.createElement("button");
  theme_button.type = "button";
  theme_button.textContent = theme_id;
  theme_button.dataset.selected = String(theme_id === default_theme_id);
  theme_button.addEventListener("click", () => {
    document.documentElement.dataset.theme = theme_id;
    for (const other of controls.querySelectorAll<HTMLButtonElement>("button")) {
      other.dataset.selected = String(other === theme_button);
    }
  });
  controls.append(theme_button);
}

function section(title: string): HTMLElement {
  const container = document.createElement("section");
  container.className = "gallery-section";
  const heading = document.createElement("h2");
  heading.textContent = title;
  const row = document.createElement("div");
  row.className = "gallery-row";
  container.append(heading, row);
  sections?.append(container);
  return row;
}

// The corner glyphs in their buttons, as the corners hold them: the artist's six, at the row's size.
const glyph_row = section("Corner glyphs");
const glyphs: [string, string][] = [
  [library_icon, "Library"],
  [unplaced_icon, "Shelve, no shelf yet"],
  [taxonomized_icon, "Shelve, shelved"],
  [configuration_icon, "Configuration"],
  [previous_page_icon, "Previous page"],
  [next_page_icon, "Next page"],
];
for (const [icon, label] of glyphs) {
  const holder = document.createElement("div");
  holder.className = "fixed-actions gallery-static";
  const button = document.createElement("button");
  button.type = "button";
  fill_glyph_button(button, icon, label);
  holder.append(button);
  glyph_row.append(holder);
}

// The dropdown on its own, with words for entries, driving itself.
const dropdown_row = section("Dropdown");
const word_dropdown = create_dropdown({
  title: "A dropdown of words",
  on_select: (value) => word_dropdown.render(word_entries, value),
});
const word_entries = ["Alder", "Birch", "Cedar", "a longer entry than the others"].map((label) => ({
  value: label,
  label,
}));
word_dropdown.render(word_entries, "Alder");
dropdown_row.append(word_dropdown.element);

// The page selector at a few sizes, each driving itself: a pick renders that page.
const page_selector_row = section("Page selector");
for (const page_count of [1, 2, 12, 110]) {
  const holder = document.createElement("div");
  holder.className = "fixed-actions gallery-static";
  const selector = create_page_selector({
    title: `${page_count} pages`,
    previous_title: "Previous page",
    next_title: "Next page",
    on_select: (page) => selector.render(page, page_count),
  });
  selector.render(page_count, page_count);
  selector.set_visible(true);
  holder.append(selector.element);
  page_selector_row.append(holder);
}

// The pagemarks, every look in the row's order: at the text's size, labeled, and at the dialog's size.
const pagemark_row = section("Pagemarks");
for (const look of pagemark_looks) pagemark_row.append(render_pagemark(look, `${look.colour}, with a label`));
const large_pagemarks = document.createElement("div");
large_pagemarks.style.fontSize = "1.5em";
large_pagemarks.append(...pagemark_looks.map((look) => render_pagemark(look)));
pagemark_row.append(large_pagemarks);

// The pagemark dialog: its card in the page flow, settling into the line beside it, and the modal from a button.
const pagemark_text: Pagemark_dialog_text = {
  heading: "Pagemark this page",
  look_title: (look) => `${look.colour} ${look.glyph}`,
  label_placeholder: "A label, or Enter for none",
};
const pagemark_dialog_row = section("Pagemark dialog");
const dialog_outcome = document.createElement("p");
dialog_outcome.textContent = "nothing chosen yet";
const show_choice = (choice: { look: (typeof pagemark_looks)[number]; label?: string } | null) => {
  if (!choice) {
    dialog_outcome.textContent = "closed without a pagemark";
    return;
  }
  dialog_outcome.replaceChildren(render_pagemark(choice.look, choice.label), ` ${choice.label ?? "unlabeled"}`);
};
const card_holder = document.createElement("div");
card_holder.className = "pagemark-dialog";
card_holder.append(build_pagemark_dialog_card(pagemark_text, show_choice).card);
const open_dialog_button = document.createElement("button");
open_dialog_button.type = "button";
open_dialog_button.textContent = "Open as a modal";
open_dialog_button.addEventListener("click", async () => show_choice(await open_pagemark_dialog(pagemark_text)));
pagemark_dialog_row.append(card_holder, open_dialog_button, dialog_outcome);

// The page selector with pagemarks on two pages, the page in view among them, driving itself.
const pagemarked_row = section("Page selector with pagemarks");
const pagemarked_pages = 12;
const pagemarks = new Map<number, Page_pagemark>([
  [3, { look: pagemark_looks[0]! }],
  [7, { look: pagemark_looks[1]!, label: "the table" }],
]);
const pagemarked_holder = document.createElement("div");
pagemarked_holder.className = "fixed-actions gallery-static";
const pagemarked_selector = create_page_selector({
  title: `${pagemarked_pages} pages, two pagemarked`,
  previous_title: "Previous page",
  next_title: "Next page",
  on_select: (page) => pagemarked_selector.render(page, pagemarked_pages, pagemarks),
});
pagemarked_selector.render(7, pagemarked_pages, pagemarks);
pagemarked_selector.set_visible(true);
pagemarked_holder.append(pagemarked_selector.element);
pagemarked_row.append(pagemarked_holder);

// The context window bar after one turn, after five, and near the window's end; each frame holds the fixed bar as the viewport's top edge would.
const context_window_bar_row = section("Context window bar");
const gallery_bar_text = {
  context_window_bar_page: (page: number) => `Page ${page}`,
  context_window_bar_messages: "messages",
  context_window_bar_tools: "tools",
  context_window_bar_rounds: "requests",
  context_window_bar_window: "Window",
  context_window_bar_used: "used",
  context_window_bar_left: "remaining",
};
const gallery_turns = [
  { request_tokens: 9_200, first_round_request_tokens: 9_200, round_count: 1 },
  { request_tokens: 31_000, first_round_request_tokens: 12_400, round_count: 4 },
  { request_tokens: 58_000, first_round_request_tokens: 33_100, round_count: 3 },
  { request_tokens: 94_000, first_round_request_tokens: 60_200, round_count: 5 },
  { request_tokens: 124_000, first_round_request_tokens: 96_500, round_count: 2 },
  { request_tokens: 176_000, first_round_request_tokens: 126_900, round_count: 6 },
  { request_tokens: 198_000, first_round_request_tokens: 179_000, round_count: 3 },
];
for (const turn_count of [1, 5, 7]) {
  const frame = document.createElement("div");
  frame.className = "gallery-fixed-frame";
  const bar = create_context_window_bar(gallery_bar_text);
  bar.render(context_window_bar_state_of(gallery_turns.slice(0, turn_count), 200_000));
  frame.append(bar.element);
  context_window_bar_row.append(frame);
}

// The prompt box as the Conversation start page composes it, without a session: the cache switch, the reserved room, the model control.
const prompt_box_row = section("Prompt box");
const prompt_box = create_prompt_box({ get_session: () => null, on_turn_started: () => undefined });
prompt_box_row.append(prompt_box.container);

// A bare select beside them, for the comparison with the browser's own.
const select_row = section("Native select, for comparison");
const native_select = document.createElement("select");
for (let n = 1; n <= 12; n += 1) {
  const option = document.createElement("option");
  option.value = String(n);
  option.textContent = String(n);
  native_select.append(option);
}
select_row.append(native_select);
