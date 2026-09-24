const single_line_input_types = new Set([
  "text",
  "password",
  "search",
  "email",
  "url",
  "tel",
  "number",
]);

const submit_button_marker = "button[data-submit-shortcut]";
const send_button_marker = "button[data-send-shortcut]";

export interface Submit_decision_inputs {
  key: string;
  is_composing: boolean;
  is_textarea: boolean;
  is_single_line_text: boolean;
  ctrl_or_meta: boolean;
  shift: boolean;
}

export function should_submit_on_key(inputs: Submit_decision_inputs): boolean {
  if (inputs.key !== "Enter" || inputs.is_composing) return false;
  if (inputs.is_textarea) return inputs.ctrl_or_meta;
  if (inputs.is_single_line_text) return !inputs.shift;
  return false;
}

export function install_submit_shortcuts(): void {
  document.addEventListener("keydown", handle_keydown);
}

function handle_keydown(event: KeyboardEvent): void {
  const target = event.target;
  // A single-line textarea shows one long value, such as an API key, over several rows; it takes Enter like a single-line input and never a line break.
  const is_single_line_textarea = target instanceof HTMLTextAreaElement && target.dataset.singleLine !== undefined;
  const is_textarea = target instanceof HTMLTextAreaElement && !is_single_line_textarea;
  const is_single_line_text =
    (target instanceof HTMLInputElement && single_line_input_types.has(target.type)) || is_single_line_textarea;
  if (!is_textarea && !is_single_line_text) {
    send_from_anywhere(event);
    return;
  }
  if (is_single_line_textarea && event.key === "Enter" && !event.isComposing) event.preventDefault();

  const submit = should_submit_on_key({
    key: event.key,
    is_composing: event.isComposing,
    is_textarea,
    is_single_line_text,
    ctrl_or_meta: event.ctrlKey || event.metaKey,
    shift: event.shiftKey,
  });
  if (!submit) return;

  const submit_button = find_submit_button(target);
  if (!submit_button || submit_button.disabled) return;

  event.preventDefault();
  submit_button.click();
}

// The page's one send button answers Ctrl+Enter wherever focus is, so sending never depends on where the cursor was left; a focused text field keeps its own Ctrl+Enter, and an open dialog owns the keyboard.
function send_from_anywhere(event: KeyboardEvent): void {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
  if (document.querySelector("dialog[open]") !== null) return;
  const send_button = Array.from(document.querySelectorAll<HTMLButtonElement>(send_button_marker)).find(
    (button) => button.closest("[hidden]") === null && !button.disabled,
  );
  if (!send_button) return;
  event.preventDefault();
  send_button.click();
}

function find_submit_button(field: Element): HTMLButtonElement | null {
  let scope = field.parentElement;
  while (scope) {
    const button = scope.querySelector<HTMLButtonElement>(submit_button_marker);
    if (button) return button;
    scope = scope.parentElement;
  }
  return null;
}
