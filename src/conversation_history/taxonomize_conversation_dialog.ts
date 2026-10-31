import "../styles/taxonomize_conversation_dialog.css";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { create_dropdown } from "../ui/dropdown";
import {
  find_category_by_name,
  normalise_category_name,
  type Stored_conversation_category,
} from "../storage/conversation_category_store";
import type { Taxonomy_proposal, Taxonomy_proposal_outcome } from "./taxonomy_proposal";

export interface Taxonomize_dialog_initial_values {
  title: string;
  summary: string;
  category_id: string;
}

export type Taxonomize_dialog_category = { kind: "existing"; category_id: string } | { kind: "new"; name: string };

export type Taxonomize_conversation_dialog_result =
  | { action: "taxonomize"; title: string; summary: string; category: Taxonomize_dialog_category }
  | { action: "cancel" };

// A proposal whose request removed the API key closes the dialog, because the page leaves for technical_config next.
export type Taxonomize_dialog_proposal_outcome = Taxonomy_proposal_outcome | { status: "API_key_removed" };

export interface Taxonomize_conversation_dialog_options {
  categories: readonly Stored_conversation_category[];
  // The stored fields of a conversation that already has a category; null opens with a proposal request instead.
  initial_values: Taxonomize_dialog_initial_values | null;
  request_proposal: () => Promise<Taxonomize_dialog_proposal_outcome>;
}

// Category ids are UUIDs, so this option value can never collide with one.
const new_category_option_value = "new_category";

/**
 * Opens the modal and resolves when the person taxonomizes or dismisses. The dialog only reports its outcome; persistence stays with the caller.
 * Escape and a backdrop click cancel through the one teardown path. Without initial values the proposal is requested at once, with the fields disabled until it lands or fails.
 */
export function open_taxonomize_conversation_dialog(
  options: Taxonomize_conversation_dialog_options,
): Promise<Taxonomize_conversation_dialog_result> {
  return new Promise((resolve) => {
    const text = current_UI_strings().taxonomize_dialog;

    const dialog = document.createElement("dialog");
    dialog.className = "taxonomize-conversation-dialog";
    const card = document.createElement("div");
    card.className = "taxonomize-conversation-dialog__card";

    const heading = document.createElement("h2");
    heading.textContent = text.heading;

    const title_input = document.createElement("input");
    title_input.type = "text";
    const summary_input = document.createElement("textarea");
    summary_input.rows = 3;
    // The shelves in creation order, then "New shelf…" as the last entry, which reveals the name field.
    const category_entries = [
      ...options.categories.map((category) => ({ value: category.category_id, label: category.name })),
      { value: new_category_option_value, label: text.new_category_option },
    ];
    // Starts on "New shelf…", so a failed proposal leaves no shelf chosen.
    let category_value = new_category_option_value;
    const category_dropdown = create_dropdown({
      title: text.category_label,
      on_select: (value) => {
        set_category(value);
        if (value === new_category_option_value) name_input.focus();
      },
    });
    const name_input = document.createElement("input");
    name_input.type = "text";

    const fields = document.createElement("div");
    fields.className = "taxonomize-conversation-dialog__fields";
    const name_field = build_field("new_category_name", text.new_category_name_label, name_input);
    fields.append(
      build_field("title", text.title_label, title_input),
      build_field("summary", text.summary_label, summary_input),
      build_field("category", text.category_label, category_dropdown.element),
      name_field,
    );

    const state_line = document.createElement("p");
    state_line.className = "taxonomize-conversation-dialog__state";

    const actions = document.createElement("div");
    actions.className = "taxonomize-conversation-dialog__actions";
    const cancel_button = build_button(text.cancel);
    const propose_again_button = build_button(text.propose_again);
    const taxonomize_button = build_button(text.taxonomize);
    taxonomize_button.className = "taxonomize-conversation-dialog__taxonomize";
    // Enter in a text field and Ctrl+Enter in the summary submit the dialog, through the app's own shortcut listener.
    taxonomize_button.dataset.submitShortcut = "";
    actions.append(cancel_button, propose_again_button, taxonomize_button);

    let settled = false;
    let proposal_in_flight = false;

    function settle(result: Taxonomize_conversation_dialog_result): void {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(result);
    }

    function set_category(value: string): void {
      category_value = value;
      category_dropdown.render(category_entries, value);
      name_field.hidden = value !== new_category_option_value;
    }

    function set_busy(busy: boolean): void {
      for (const control of [title_input, summary_input, name_input, propose_again_button, taxonomize_button]) {
        control.disabled = busy;
      }
      category_dropdown.set_disabled(busy);
    }

    function apply_proposal(proposal: Taxonomy_proposal): void {
      title_input.value = proposal.title;
      summary_input.value = proposal.summary;
      const existing = find_category_by_name(options.categories, proposal.category);
      if (existing) {
        set_category(existing.category_id);
        name_input.value = "";
      } else {
        set_category(new_category_option_value);
        name_input.value = normalise_category_name(proposal.category);
      }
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
    function chosen_category(): Taxonomize_dialog_category | null {
      if (category_value !== new_category_option_value) {
        return category_value ? { kind: "existing", category_id: category_value } : null;
      }
      const name = normalise_category_name(name_input.value);
      if (!name) return null;
      const existing = find_category_by_name(options.categories, name);
      return existing ? { kind: "existing", category_id: existing.category_id } : { kind: "new", name };
    }

    function handle_taxonomize(): void {
      const title = title_input.value.trim();
      if (!title) {
        state_line.textContent = text.title_required;
        title_input.focus();
        return;
      }
      const category = chosen_category();
      if (!category) {
        state_line.textContent = text.category_required;
        if (category_value === new_category_option_value) name_input.focus();
        else category_dropdown.focus();
        return;
      }
      settle({ action: "taxonomize", title, summary: summary_input.value.trim(), category });
    }

    cancel_button.addEventListener("click", () => settle({ action: "cancel" }));
    propose_again_button.addEventListener("click", () => {
      void run_proposal();
    });
    taxonomize_button.addEventListener("click", handle_taxonomize);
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
      set_category(options.initial_values.category_id);
    } else {
      set_category(new_category_option_value);
    }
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
  field.className = "taxonomize-conversation-dialog__field";
  const label = document.createElement("label");
  control.id = `taxonomize_conversation_dialog_${field_name}`;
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
