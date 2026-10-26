import next_page_icon from "../../assets/icons/next_page.svg?raw";
import previous_page_icon from "../../assets/icons/previous_page.svg?raw";
import { create_dropdown, type Dropdown_entry } from "./dropdown";
import { fill_glyph_button } from "./fixed_actions";
import { render_pagemark, type Pagemark_look } from "./pagemark";

export interface Page_pagemark {
  look: Pagemark_look;
  label?: string;
}

/**
 * The page selector, a fixed action in the bottom-right corner of the Conversation page: the
 * previous page, a dropdown with every page's number, and the next page. It pages through the
 * complete turns from anywhere in the chat. The page drives it: `render` tells it the page in view,
 * the number of pages and the pagemarks by page, `set_visible` follows the waiting state, and
 * `on_select` asks for a page. A pagemarked page shows its pagemark behind its number.
 */
export interface Page_selector {
  element: HTMLElement;
  // The page is counted from 1. A page count of 0 leaves the dropdown empty.
  render(page: number, page_count: number, pagemarks?: ReadonlyMap<number, Page_pagemark>): void;
  set_visible(visible: boolean): void;
}

export function create_page_selector(config: {
  title: string;
  previous_title: string;
  next_title: string;
  on_select: (page: number) => void;
}): Page_selector {
  const element = document.createElement("div");
  element.className = "page-selector";
  element.hidden = true;

  const previous_button = document.createElement("button");
  previous_button.type = "button";
  fill_glyph_button(previous_button, previous_page_icon, config.previous_title);
  const dropdown = create_dropdown({
    title: config.title,
    on_select: (value) => config.on_select(Number(value)),
  });
  const next_button = document.createElement("button");
  next_button.type = "button";
  fill_glyph_button(next_button, next_page_icon, config.next_title);
  // The arrows as one pair above, the number below: the hand flips pages without crossing the dropdown.
  const arrows = document.createElement("div");
  arrows.className = "page-selector-arrows";
  arrows.append(previous_button, next_button);
  element.append(arrows, dropdown.element);

  let current_page = 0;
  let page_count = 0;

  previous_button.addEventListener("click", () => {
    if (current_page > 1) config.on_select(current_page - 1);
  });
  next_button.addEventListener("click", () => {
    if (current_page < page_count) config.on_select(current_page + 1);
  });

  function render(page: number, next_page_count: number, pagemarks: ReadonlyMap<number, Page_pagemark> = new Map()): void {
    // Every page keeps its pagemark cell, filled or empty, so the numbers stay in one column.
    const entries: Dropdown_entry[] = Array.from({ length: next_page_count }, (_, index) => {
      const pagemark = pagemarks.get(index + 1);
      return {
        value: String(index + 1),
        label: String(index + 1),
        mark: () => (pagemark ? render_pagemark(pagemark.look, pagemark.label) : null),
      };
    });
    page_count = next_page_count;
    current_page = page_count === 0 ? 0 : page;
    dropdown.render(entries, String(current_page));
    previous_button.disabled = current_page <= 1;
    next_button.disabled = current_page >= page_count;
  }

  return {
    element,
    render,
    set_visible(visible) {
      element.hidden = !visible;
    },
  };
}
