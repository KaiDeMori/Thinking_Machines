import "../styles/sort_conversation_dialog.css";
import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  find_category_by_name,
  normalise_category_name,
  type Stored_conversation_category,
} from "../storage/conversation_category_store";
import type { Sort_proposal, Sort_proposal_outcome } from "./sort_proposal";

export interface Sort_dialog_initial_values {
  title: string;
  summary: string;
  category_id: string;
}

export type Sort_dialog_category = { kind: "existing"; category_id: string } | { kind: "new"; name: string };

export type Sort_conversation_dialog_result =
  | { action: "sort"; title: string; summary: string; category: Sort_dialog_category }
  | { action: "cancel" };

// A proposal whose request removed the API key closes the dialog, because the page leaves for technical_config next.
export type Sort_dialog_proposal_outcome = Sort_proposal_outcome | { status: "API_key_removed" };

export interface Sort_conversation_dialog_options {
  categories: readonly Stored_conversation_category[];
  // The stored fields of a conversation that already has a category; null opens with a proposal request instead.
  initial_values: Sort_dialog_initial_values | null;
  request_proposal: () => Promise<Sort_dialog_proposal_outcome>;
}

// Category ids are UUIDs, so this option value can never collide with one.
const new_category_option_value = "new_category";

/**
 * Opens the modal and resolves when the person sorts or dismisses. The dialog only reports its outcome; persistence stays with the caller.
 * Escape and a backdrop click cancel through the one teardown path. Without initial values the proposal is requested at once, with the fields disabled until it lands or fails.
 */
export function open_sort_conversation_dialog(
  options: Sort_conversation_dialog_options,
): Promise<Sort_conversation_dialog_result> {
  return new Promise((resolve) => {
    const text = current_UI_strings().sort_dialog;

    const dialog = document.createElement("dialog");
    dialog.className = "sort-conversation-dialog";
    const card = document.createElement("div");
    card.className = "sort-conversation-dialog__card";

    const heading = document.createElement("h2");
    heading.textContent = text.heading;

    const title_input = document.createElement("input");
    title_input.type = "text";
    const summary_input = document.createElement("textarea");
    summary_input.rows = 3;
    const category_select = document.createElement("select");
    for (const category of options.categories) {
      const option = document.createElement("option");
      option.value = category.category_id;
      option.textContent = category.name;
      category_select.append(option);
    }
    const new_category_option = document.createElement("option");
    new_category_option.value = new_category_option_value;
    new_category_option.textContent = text.new_category_option;
    category_select.append(new_category_option);
    const name_input = document.createElement("input");
    name_input.type = "text";

    const fields = document.createElement("div");
    fields.className = "sort-conversation-dialog__fields";
    const name_field = build_field("new_category_name", text.new_category_name_label, name_input);
    fields.append(
      build_field("title", text.title_label, title_input),
      build_field("summary", text.summary_label, summary_input),
      build_field("category", text.category_label, category_select),
      name_field,
    );

    const state_line = document.createElement("p");
    state_line.className = "sort-conversation-dialog__state";

    const actions = document.createElement("div");
    actions.className = "sort-conversation-dialog__actions";
    const cancel_button = build_button(text.cancel);
    const propose_again_button = build_button(text.propose_again);
    const sort_button = build_button(text.sort);
    sort_button.className = "sort-conversation-dialog__sort";
    // Enter in a text field and Ctrl+Enter in the summary submit the dialog, through the app's own shortcut listener.
    sort_button.dataset.submitShortcut = "";
    actions.append(cancel_button, propose_again_button, sort_button);

    let settled = false;
    let proposal_in_flight = false;

    function settle(result: Sort_conversation_dialog_result): void {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(result);
    }

    function reflect_category_choice(): void {
      name_field.hidden = category_select.value !== new_category_option_value;
    }

    function set_busy(busy: boolean): void {
      for (const control of [title_input, summary_input, category_select, name_input, propose_again_button, sort_button]) {
        control.disabled = busy;
      }
    }

    function apply_proposal(proposal: Sort_proposal): void {
      title_input.value = proposal.title;
      summary_input.value = proposal.summary;
      const existing = find_category_by_name(options.categories, proposal.category);
      if (existing) {
        category_select.value = existing.category_id;
        name_input.value = "";
      } else {
        category_select.value = new_category_option_value;
        name_input.value = normalise_category_name(proposal.category);
      }
      reflect_category_choice();
    }

    async function run_proposal(): Promise<void> {
      if (proposal_in_flight) return;
      proposal_in_flight = true;
      state_line.textContent = text.waiting_line;
      set_busy(true);
      try {
        const outcome = await options.request_proposal();
        if (settled) return;
        if (outcome.status === "API_key_removed") {
          settle({ action: "cancel" });
          return;
        }
        if (outcome.status === "proposed") {
          apply_proposal(outcome.proposal);
          state_line.textContent = "";
        } else {
          state_line.textContent = text.failure_line;
        }
      } finally {
        proposal_in_flight = false;
        if (!settled) {
          set_busy(false);
          title_input.focus();
        }
      }
    }

    // A new name that matches an existing category by the matching rule selects that category instead of creating a duplicate.
    function chosen_category(): Sort_dialog_category | null {
      if (category_select.value !== new_category_option_value) {
        return category_select.value ? { kind: "existing", category_id: category_select.value } : null;
      }
      const name = normalise_category_name(name_input.value);
      if (!name) return null;
      const existing = find_category_by_name(options.categories, name);
      return existing ? { kind: "existing", category_id: existing.category_id } : { kind: "new", name };
    }

    function handle_sort(): void {
      const title = title_input.value.trim();
      if (!title) {
        state_line.textContent = text.title_required;
        title_input.focus();
        return;
      }
      const category = chosen_category();
      if (!category) {
        state_line.textContent = text.category_required;
        (category_select.value === new_category_option_value ? name_input : category_select).focus();
        return;
      }
      settle({ action: "sort", title, summary: summary_input.value.trim(), category });
    }

    category_select.addEventListener("change", () => {
      reflect_category_choice();
      if (category_select.value === new_category_option_value) name_input.focus();
    });
    cancel_button.addEventListener("click", () => settle({ action: "cancel" }));
    propose_again_button.addEventListener("click", () => {
      void run_proposal();
    });
    sort_button.addEventListener("click", handle_sort);
    // ESC fires the dialog's own cancel event; take it over so the single teardown path runs.
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      settle({ action: "cancel" });
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) settle({ action: "cancel" });
    });

    card.append(heading, fields, state_line, actions);
    dialog.append(card);
    document.body.append(dialog);

    if (options.initial_values) {
      title_input.value = options.initial_values.title;
      summary_input.value = options.initial_values.summary;
      category_select.value = options.initial_values.category_id;
    } else {
      category_select.value = new_category_option_value;
    }
    reflect_category_choice();
    dialog.showModal();
    if (options.initial_values) {
      title_input.focus();
    } else {
      void run_proposal();
    }
  });
}

function build_field(field_name: string, label_text: string, control: HTMLElement): HTMLDivElement {
  const field = document.createElement("div");
  field.className = "sort-conversation-dialog__field";
  const label = document.createElement("label");
  control.id = `sort_conversation_dialog_${field_name}`;
  label.htmlFor = control.id;
  label.textContent = label_text;
  field.append(label, control);
  return field;
}

function build_button(label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  return button;
}
