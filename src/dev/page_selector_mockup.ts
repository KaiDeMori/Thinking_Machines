import "../styles/theme_tokens.css";
import "../styles/app.css";
import "../styles/fixed_actions.css";

import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { default_theme_id, theme_ids } from "../theme/theme_catalog";
import { create_page_selector, type Page_pagemark } from "../ui/page_selector";
import { pagemark_looks } from "../ui/pagemark";

/**
 * The page selector on its own, a dev page: with pagemarks, at the corner's size and at twice it, in
 * every theme, with two- and three-digit page numbers in one list. Open it on the dev server at
 * `src/dev/page_selector_mockup.html`, open the list, see whether the numbers keep their column.
 */
register_bundled_fonts();
apply_font();
document.documentElement.dataset.theme = default_theme_id;

const controls = document.getElementById("gallery_controls");
const sections = document.getElementById("gallery_sections");
if (!controls || !sections) throw new Error("The mockup page is missing its mount points.");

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

// Pagemarks on a two-digit page, on a three-digit page, and on the page in view.
const pagemarks = new Map<number, Page_pagemark>([
  [7, { look: pagemark_looks[0]!, label: "the table" }],
  [42, { look: pagemark_looks[1]! }],
  [100, { look: pagemark_looks[2]!, label: "a hundred" }],
]);

function page_selector_holder(page_count: number, page: number, large: boolean): HTMLElement {
  const holder = document.createElement("div");
  holder.className = large ? "fixed-actions gallery-static gallery-large" : "fixed-actions gallery-static";
  const selector = create_page_selector({
    title: `${page_count} pages`,
    previous_title: "Previous page",
    next_title: "Next page",
    on_select: (next_page) => selector.render(next_page, page_count, pagemarks),
  });
  selector.render(page, page_count, pagemarks);
  selector.set_visible(true);
  holder.append(selector.element);
  return holder;
}

const corner_size_row = section("At the corner's size: 12 pages, then 123 pages, page 7 in view");
corner_size_row.append(page_selector_holder(12, 7, false), page_selector_holder(123, 7, false));

const large_row = section("At twice the size: 123 pages, page 100 in view");
large_row.append(page_selector_holder(123, 100, true));
