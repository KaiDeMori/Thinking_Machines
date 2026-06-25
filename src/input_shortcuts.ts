// A single, app-wide policy for submitting text fields from the keyboard, installed once so no
// input carries its own handler. A single-line input submits on Enter or Ctrl/Cmd+Enter; a
// multi-line textarea submits only on Ctrl/Cmd+Enter, so a plain Enter always inserts a new
// line. "Submit" means activating the field's primary button, which each page marks declaratively
// with the data-submit-shortcut attribute.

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

export interface Submit_decision_inputs {
  key: string;
  is_composing: boolean;
  is_textarea: boolean;
  is_single_line_text: boolean;
  ctrl_or_meta: boolean;
  shift: boolean;
}

// The pure policy, kept separate from the DOM so it can be reasoned about and tested directly.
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
  const is_textarea = target instanceof HTMLTextAreaElement;
  const is_single_line_text =
    target instanceof HTMLInputElement && single_line_input_types.has(target.type);
  if (!is_textarea && !is_single_line_text) return;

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

// The field's primary button lives in the nearest ancestor that contains a marked button, so a
// field pairs with the closest submit (e.g. the prompt box's own Send), never an unrelated
// button elsewhere on the page.
function find_submit_button(field: Element): HTMLButtonElement | null {
  let scope = field.parentElement;
  while (scope) {
    const button = scope.querySelector<HTMLButtonElement>(submit_button_marker);
    if (button) return button;
    scope = scope.parentElement;
  }
  return null;
}
