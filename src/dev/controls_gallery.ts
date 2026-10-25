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
import { create_page_selector } from "../ui/page_selector";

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
const word_entries = ["Opus 5", "Sonnet 5", "Fable 5.1", "a longer entry than the others"].map((label) => ({
  value: label,
  label,
}));
word_dropdown.render(word_entries, "Opus 5");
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
