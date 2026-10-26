import "../styles/dropdown.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";

/**
 * The app's own dropdown, in place of the browser's select: a button that shows the current entry
 * and a chevron, and a list of buttons that opens below it, or above it when the button stands near
 * the bottom of the viewport. The list is a popover, so the browser keeps it in the top layer and
 * closes it on Escape and on a click outside. Arrows move through the entries, Enter picks, a click
 * picks. The dropdown knows nothing of what it lists: entries in, a value out.
 */
export interface Dropdown_entry {
  value: string;
  label: string;
  // An entry with a mark keeps a cell after its label, in the list and on the button; the mark fills the
  // cell, built anew for each place it shows, or leaves it empty with null, so the cells line up.
  mark?: () => HTMLElement | null;
}

export interface Dropdown {
  element: HTMLElement;
  // The entries to offer and the value among them that is current. Called again whenever either changes.
  render(entries: readonly Dropdown_entry[], value: string): void;
  set_disabled(disabled: boolean): void;
  focus(): void;
}

const list_gap_pixels = 4;
let next_list_id = 0;

export function create_dropdown(config: { title: string; on_select: (value: string) => void }): Dropdown {
  const element = document.createElement("span");
  element.className = "dropdown";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "dropdown-button";
  button.title = config.title;
  const label = document.createElement("span");
  label.className = "dropdown-label";
  const mark_cell = document.createElement("span");
  mark_cell.className = "dropdown-mark";
  mark_cell.hidden = true;
  const chevron = document.createElement("span");
  chevron.className = "dropdown-chevron";
  // Bundled icon markup, not model output, so it needs no sanitising.
  chevron.innerHTML = chevron_down_icon;
  button.append(label, mark_cell, chevron);

  const list = document.createElement("div");
  list.className = "dropdown-list";
  list.id = `dropdown_list_${next_list_id}`;
  next_list_id += 1;
  list.popover = "auto";
  button.setAttribute("popovertarget", list.id);

  element.append(button, list);

  let current_value = "";

  function entry_buttons(): HTMLButtonElement[] {
    return Array.from(list.querySelectorAll<HTMLButtonElement>(".dropdown-entry"));
  }

  function render(entries: readonly Dropdown_entry[], value: string): void {
    current_value = value;
    list.replaceChildren();
    for (const entry of entries) {
      const entry_button = document.createElement("button");
      entry_button.type = "button";
      entry_button.className = "dropdown-entry";
      entry_button.dataset.value = entry.value;
      const entry_label = document.createElement("span");
      entry_label.className = "dropdown-entry-label";
      entry_label.textContent = entry.label;
      entry_button.append(entry_label);
      if (entry.mark) entry_button.append(build_mark_cell(entry.mark()));
      if (entry.value === value) entry_button.dataset.selected = "";
      entry_button.addEventListener("click", () => {
        // The simulated browser of the tests has no popover; the real ones close the list here.
        list.hidePopover?.();
        if (entry.value !== current_value) config.on_select(entry.value);
      });
      list.append(entry_button);
    }
    const current = entries.find((entry) => entry.value === value);
    label.textContent = current?.label ?? "";
    mark_cell.replaceChildren(current?.mark?.() ?? "");
    mark_cell.hidden = current?.mark === undefined;
  }

  function build_mark_cell(mark: HTMLElement | null): HTMLSpanElement {
    const cell = document.createElement("span");
    cell.className = "dropdown-mark";
    if (mark) cell.append(mark);
    return cell;
  }

  // The list sits where the button is: below it, or above it when there is more room above. Placed before the popover is shown, so the first paint is the right one; the list has no height to measure yet, so the side with more room decides. The top layer frees it from every ancestor, so the position is the viewport's.
  function place_list(): void {
    const anchor = button.getBoundingClientRect();
    list.style.left = `${anchor.left}px`;
    list.style.minWidth = `${anchor.width}px`;
    const space_below = window.innerHeight - anchor.bottom;
    if (space_below >= anchor.top) {
      list.style.top = `${anchor.bottom + list_gap_pixels}px`;
      list.style.bottom = "auto";
      list.style.maxHeight = `${space_below - 2 * list_gap_pixels}px`;
    } else {
      list.style.top = "auto";
      list.style.bottom = `${window.innerHeight - anchor.top + list_gap_pixels}px`;
      list.style.maxHeight = `${anchor.top - 2 * list_gap_pixels}px`;
    }
  }

  list.addEventListener("beforetoggle", (event) => {
    if ((event as ToggleEvent).newState === "open") place_list();
  });

  // The list's scrollbar takes its width from the entries, and the button has no scrollbar. The
  // measured width lets the stylesheet keep the entries' columns under the button's. The list is
  // measured once it is laid out; an overlay scrollbar measures as zero.
  function measure_scrollbar(): void {
    const style = getComputedStyle(list);
    const borders = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const scrollbar_width = Math.max(0, list.offsetWidth - list.clientWidth - borders);
    list.style.setProperty("--dropdown-scrollbar-width", `${scrollbar_width}px`);
  }

  list.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "open") {
      measure_scrollbar();
      const selected = entry_buttons().find((entry_button) => entry_button.dataset.selected !== undefined);
      selected?.scrollIntoView({ block: "nearest" });
      (selected ?? entry_buttons()[0])?.focus();
      return;
    }
    // Closed by Escape or by a pick: focus goes back to the button. A click outside left focus elsewhere already, and keeps it.
    if (document.activeElement === document.body || list.contains(document.activeElement)) button.focus();
  });

  list.addEventListener("keydown", (event) => {
    const buttons = entry_buttons();
    const index = buttons.findIndex((entry_button) => entry_button === document.activeElement);
    let next: number | null = null;
    if (event.key === "ArrowDown") next = Math.min(buttons.length - 1, index + 1);
    if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = buttons.length - 1;
    if (next === null) return;
    event.preventDefault();
    buttons[next]?.focus();
  });

  return {
    element,
    render,
    set_disabled(disabled) {
      button.disabled = disabled;
    },
    focus() {
      button.focus();
    },
  };
}
