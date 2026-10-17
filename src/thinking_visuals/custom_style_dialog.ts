import { judge_hotkey_entry, type Hotkey_entry_verdict } from "./thinking_visual_hotkeys";
import { canvas_to_blob, paint_thumbnail, thumbnail_size } from "./thumbnail/thumbnail";

export type Custom_style_dialog_mode = "create" | "edit";

export interface Custom_style_dialog_options {
  /** Where the modal mounts — a cloud world's shadow root, so it wears the world look. */
  host: HTMLElement | ShadowRoot;
  world_id: string;
  /** The live authored settings the emblem is painted from. */
  settings: object;
  mode: Custom_style_dialog_mode;
  /** The starting name, pre-filled in edit mode. */
  initial_display_name?: string;
  /** The starting hotkey, pre-filled in edit mode. */
  initial_hotkey?: string;
  /** Every hotkey this style cannot take, mapped to the caption of the button that carries it: the shipped buttons and every other saved style. */
  hotkey_owners: ReadonlyMap<string, string>;
}

export type Custom_style_dialog_result =
  | { action: "save"; display_name: string; hotkey: string | undefined; image_blob: Blob }
  | { action: "delete" }
  | { action: "cancel" };

const name_placeholder = "<Title>";

// Both durations start at the click that arms Delete: for the quiet second Delete ignores every click while Save glows, and at the end of the arming window an unconfirmed Delete disarms on its own.
const delete_quiet_milliseconds = 1000;
const delete_arming_window_milliseconds = 5000;

type Hotkey_field_action = { kind: "replace"; character: string } | { kind: "clear" };

// The field records a key press rather than taking typed text: every single character replaces what it holds, so a new key never waits for the old one to be deleted. Named keys such as Tab, Enter, and Escape keep their own behaviour.
function hotkey_field_action_for(event: KeyboardEvent): Hotkey_field_action | null {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return null;
  if (event.key === "Backspace" || event.key === "Delete") return { kind: "clear" };
  return Array.from(event.key).length === 1 ? { kind: "replace", character: event.key } : null;
}

function is_rejection(verdict: Hotkey_entry_verdict): boolean {
  return verdict.kind === "taken" || verdict.kind === "not_letter_or_digit";
}

function hotkey_message_for(verdict: Hotkey_entry_verdict): string {
  switch (verdict.kind) {
    case "taken":
      return `Already used by ${verdict.taken_by}.`;
    case "not_letter_or_digit":
      return "Letters and digits only.";
    case "none":
    case "accepted":
      return "";
  }
}

function random_seed(): number {
  return Math.floor(Math.random() * 0xffffffff);
}

/** Opens the create/edit/delete modal and resolves when the person commits, deletes, or dismisses. The dialog only reports its outcome — persistence is the caller's. The emblem is painted on a document-level scratch canvas, where the capture path's SVG filters (injected into `document.body`) resolve, and shown in the preview via `drawImage`, so nothing depends on filter references resolving inside the shadow root the dialog lives in. */
export function open_custom_style_dialog(
  options: Custom_style_dialog_options,
): Promise<Custom_style_dialog_result> {
  return new Promise((resolve) => {
    const scratch = document.createElement("canvas");
    scratch.width = thumbnail_size;
    scratch.height = thumbnail_size;
    scratch.style.position = "absolute";
    scratch.style.left = "-9999px";
    scratch.style.top = "0";
    document.body.append(scratch);
    const scratch_context = scratch.getContext("2d");

    const dialog = document.createElement("dialog");
    dialog.className = "custom-style-dialog";

    const card = document.createElement("div");
    card.className = "custom-style-dialog__card";

    const preview = document.createElement("canvas");
    preview.className = "custom-style-dialog__preview";
    preview.width = thumbnail_size;
    preview.height = thumbnail_size;
    const preview_context = preview.getContext("2d");

    const reroll_button = document.createElement("button");
    reroll_button.type = "button";
    reroll_button.className = "custom-style-dialog__reroll";
    reroll_button.textContent = "Reroll 🎲";

    const name_input = document.createElement("input");
    name_input.type = "text";
    name_input.className = "custom-style-dialog__name";
    name_input.placeholder = name_placeholder;
    name_input.value = options.initial_display_name ?? "";

    const hotkey_row = document.createElement("label");
    hotkey_row.className = "custom-style-dialog__hotkey-row";
    const hotkey_label = document.createElement("span");
    hotkey_label.className = "custom-style-dialog__hotkey-label";
    hotkey_label.textContent = "Hotkey";
    const hotkey_input = document.createElement("input");
    hotkey_input.type = "text";
    hotkey_input.className = "custom-style-dialog__hotkey";
    hotkey_input.maxLength = 1;
    hotkey_input.autocomplete = "off";
    hotkey_input.spellcheck = false;
    hotkey_input.value = options.initial_hotkey ?? "";
    hotkey_row.append(hotkey_label, hotkey_input);

    // Always present and emptied rather than hidden, so the stylesheet alone decides whether an empty line takes space.
    const hotkey_message = document.createElement("p");
    hotkey_message.className = "custom-style-dialog__hotkey-message";

    const actions = document.createElement("div");
    actions.className = "custom-style-dialog__actions";

    const cancel_button = document.createElement("button");
    cancel_button.type = "button";
    cancel_button.className = "custom-style-dialog__cancel";
    cancel_button.textContent = "Cancel";

    const save_button = document.createElement("button");
    save_button.type = "button";
    save_button.className = "custom-style-dialog__save";
    save_button.textContent = "Save";

    const delete_button = options.mode === "edit" ? document.createElement("button") : null;
    if (delete_button) {
      delete_button.type = "button";
      delete_button.className = "custom-style-dialog__delete";
      delete_button.dataset.confirming = "false";
      delete_button.textContent = "Delete";
    }

    let seed = random_seed();
    let settled = false;
    let delete_confirming = false;
    let delete_quiet_timer: ReturnType<typeof setTimeout> | null = null;
    let delete_arming_window_timer: ReturnType<typeof setTimeout> | null = null;

    function repaint(): void {
      if (!scratch_context || !preview_context) return;
      paint_thumbnail(scratch_context, options.world_id, options.settings, seed);
      preview_context.clearRect(0, 0, thumbnail_size, thumbnail_size);
      preview_context.drawImage(scratch, 0, 0);
    }

    function hotkey_verdict(): Hotkey_entry_verdict {
      return judge_hotkey_entry(hotkey_input.value, options.hotkey_owners);
    }

    function refresh_hotkey_feedback(): void {
      const verdict = hotkey_verdict();
      hotkey_input.dataset.rejected = String(is_rejection(verdict));
      const message = hotkey_message_for(verdict);
      hotkey_message.textContent = message;
      hotkey_message.title = message;
    }

    function refresh_save_enabled(): void {
      save_button.disabled = name_input.value.trim() === "" || is_rejection(hotkey_verdict());
    }

    function end_delete_quiet(): void {
      if (delete_quiet_timer !== null) clearTimeout(delete_quiet_timer);
      delete_quiet_timer = null;
      save_button.classList.remove("glowing");
    }

    // Every path that disarms Delete, and closing the dialog, clears both timers, so no timer outlives the armed state or fires on a closed dialog.
    function clear_delete_timers(): void {
      end_delete_quiet();
      if (delete_arming_window_timer !== null) clearTimeout(delete_arming_window_timer);
      delete_arming_window_timer = null;
    }

    function reset_delete_confirm(): void {
      if (!delete_button || !delete_confirming) return;
      clear_delete_timers();
      delete_confirming = false;
      delete_button.dataset.confirming = "false";
      delete_button.textContent = "Delete";
    }

    function settle(result: Custom_style_dialog_result): void {
      if (settled) return;
      settled = true;
      clear_delete_timers();
      if (dialog.open) dialog.close();
      dialog.remove();
      scratch.remove();
      resolve(result);
    }

    reroll_button.addEventListener("click", () => {
      seed = random_seed();
      repaint();
      reset_delete_confirm();
    });
    name_input.addEventListener("input", () => {
      refresh_save_enabled();
      reset_delete_confirm();
    });
    function handle_hotkey_change(): void {
      refresh_hotkey_feedback();
      refresh_save_enabled();
      reset_delete_confirm();
    }

    hotkey_input.addEventListener("keydown", (event) => {
      const action = hotkey_field_action_for(event);
      if (action === null) return;
      event.preventDefault();
      hotkey_input.value = action.kind === "replace" ? action.character : "";
      handle_hotkey_change();
    });
    hotkey_input.addEventListener("input", handle_hotkey_change);
    cancel_button.addEventListener("click", () => settle({ action: "cancel" }));
    save_button.addEventListener("click", async () => {
      if (save_button.disabled) return;
      const image_blob = await canvas_to_blob(scratch);
      const verdict = hotkey_verdict();
      settle({
        action: "save",
        display_name: name_input.value.trim(),
        hotkey: verdict.kind === "accepted" ? verdict.hotkey : undefined,
        image_blob,
      });
    });
    delete_button?.addEventListener("click", (event) => {
      // The browser counts a series of clicks in `detail`, following the system's double-click setting: 1 for a single click, 2 for the second click of a double-click, 0 for a press of Enter or Space. The button ignores a click counted above 1, so the second click of a double-click cannot confirm what its first click armed.
      if (event.detail > 1) return;
      if (!delete_confirming) {
        delete_confirming = true;
        delete_button.dataset.confirming = "true";
        delete_button.textContent = "Confirm delete";
        save_button.classList.add("glowing");
        delete_quiet_timer = setTimeout(end_delete_quiet, delete_quiet_milliseconds);
        delete_arming_window_timer = setTimeout(reset_delete_confirm, delete_arming_window_milliseconds);
        return;
      }
      // The quiet second ignores every click, a press of Enter or Space included, so no hurried hand confirms what it has just armed.
      if (delete_quiet_timer !== null) return;
      settle({ action: "delete" });
    });

    // ESC fires the dialog's own cancel event; take it over so the single teardown path runs.
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      settle({ action: "cancel" });
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) settle({ action: "cancel" });
    });
    // The modal owns the keyboard while open: keep the world's hotkeys from firing behind it.
    dialog.addEventListener("keydown", (event) => event.stopPropagation());

    if (delete_button) actions.append(delete_button);
    actions.append(cancel_button, save_button);
    card.append(preview, reroll_button, name_input, hotkey_row, hotkey_message, actions);
    dialog.append(card);
    options.host.append(dialog);

    repaint();
    refresh_hotkey_feedback();
    refresh_save_enabled();
    dialog.showModal();
    name_input.focus();
    if (options.mode === "edit") name_input.select();
  });
}
