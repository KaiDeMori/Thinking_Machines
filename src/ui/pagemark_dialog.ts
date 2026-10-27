import "../styles/pagemark.css";
import { pagemark_colour_ids, pagemark_looks, render_pagemark, type Pagemark_look } from "./pagemark";

export interface Pagemark_choice {
  look: Pagemark_look;
  label?: string;
}

export interface Pagemark_dialog_text {
  heading: string;
  look_title: (look: Pagemark_look) => string;
  label_placeholder: string;
}

export const pagemark_label_max_length = 20;

export function build_pagemark_dialog_card(
  text: Pagemark_dialog_text,
  on_settle: (choice: Pagemark_choice) => void,
): { card: HTMLElement; focus(): void } {
  const card = document.createElement("div");
  card.className = "pagemark-dialog__card";

  const heading = document.createElement("h2");
  heading.textContent = text.heading;

  const label_input = document.createElement("input");
  label_input.type = "text";
  label_input.className = "pagemark-dialog__label";
  label_input.maxLength = pagemark_label_max_length;
  label_input.placeholder = text.label_placeholder;

  // One row per glyph, the colours along it; the looks are in that order, so a flat index names a row and a column.
  const rows = document.createElement("div");
  rows.className = "pagemark-dialog__rows";
  const colours_per_row = pagemark_colour_ids.length;
  let selected_index = 0;
  const choice_buttons = pagemark_looks.map((look, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pagemark-dialog__choice";
    button.title = text.look_title(look);
    button.append(render_pagemark(look));
    button.addEventListener("click", () => {
      select(index);
      label_input.focus();
    });
    return button;
  });
  for (let start = 0; start < choice_buttons.length; start += colours_per_row) {
    const row = document.createElement("div");
    row.className = "pagemark-dialog__row";
    row.append(...choice_buttons.slice(start, start + colours_per_row));
    rows.append(row);
  }

  function select(index: number): void {
    selected_index = index;
    choice_buttons.forEach((button, button_index) => {
      if (button_index === index) button.dataset.selected = "";
      else delete button.dataset.selected;
      button.tabIndex = button_index === index ? 0 : -1;
    });
  }

  rows.addEventListener("keydown", (event) => {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = Math.min(choice_buttons.length - 1, selected_index + 1);
    if (event.key === "ArrowLeft") next = Math.max(0, selected_index - 1);
    if (event.key === "ArrowDown") next = Math.min(choice_buttons.length - 1, selected_index + colours_per_row);
    if (event.key === "ArrowUp") next = Math.max(0, selected_index - colours_per_row);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = choice_buttons.length - 1;
    if (next === null) return;
    event.preventDefault();
    select(next);
    choice_buttons[next]?.focus();
  });

  label_input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const look = pagemark_looks[selected_index];
    if (!look) return;
    const label = label_input.value.trim();
    on_settle(label ? { look, label } : { look });
  });

  card.append(heading, rows, label_input);
  select(0);
  return {
    card,
    focus: () => choice_buttons[selected_index]?.focus(),
  };
}

export function open_pagemark_dialog(text: Pagemark_dialog_text): Promise<Pagemark_choice | null> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "pagemark-dialog";
    let settled = false;
    function settle(result: Pagemark_choice | null): void {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(result);
    }
    const { card, focus } = build_pagemark_dialog_card(text, settle);
    dialog.append(card);
    dialog.addEventListener("close", () => settle(null));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) settle(null);
    });
    document.body.append(dialog);
    dialog.showModal();
    focus();
  });
}
