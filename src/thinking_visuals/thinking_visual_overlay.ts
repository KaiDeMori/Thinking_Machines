import type { Active_thinking_visual, Thinking_visual } from "./thinking_visual_set";

const reveal_button_label = "Show me";

export interface Thinking_visual_overlay_config {
  // The shared "Show me" action. The overlay's reveal button and the page's reveal button trigger
  // the very same reveal, so there is only ever one way to reveal a response.
  on_reveal: () => void;
}

export interface Thinking_visual_overlay {
  readonly element: HTMLElement;
  activate(visual: Thinking_visual): void;
  finish(): void;
  deactivate(): void;
  is_active(): boolean;
}

// The full-viewport host a thinking visual lives in once the user steps into it. It owns the
// scene, the bottom-centre "Show me" button (shown only once the reply has arrived), and the ESC
// key that leaves the visual. Leaving via ESC is purely visual — it tears the scene down and
// changes nothing about the conversation or the pending reply (see planning/thinking_time.md).
export function create_thinking_visual_overlay(
  config: Thinking_visual_overlay_config,
): Thinking_visual_overlay {
  const element = document.createElement("div");
  element.className = "thinking-visual-overlay";
  element.hidden = true;

  const visual_host = document.createElement("div");
  visual_host.className = "thinking-visual-overlay-host";

  const reveal_button = document.createElement("button");
  reveal_button.type = "button";
  reveal_button.className = "thinking-visual-overlay-reveal";
  reveal_button.textContent = reveal_button_label;
  reveal_button.hidden = true;
  reveal_button.addEventListener("click", () => config.on_reveal());

  element.append(visual_host, reveal_button);

  let active_visual: Active_thinking_visual | null = null;

  function handle_keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      deactivate();
    }
  }

  function tear_down_visual(): void {
    active_visual?.stop();
    active_visual = null;
  }

  function activate(visual: Thinking_visual): void {
    tear_down_visual();
    const created = visual.create();
    active_visual = created;
    visual_host.append(created.element);
    created.start();
    created.run();
    reveal_button.hidden = true;
    element.hidden = false;
    document.addEventListener("keydown", handle_keydown);
  }

  function finish(): void {
    active_visual?.finish();
    reveal_button.hidden = false;
  }

  function deactivate(): void {
    if (active_visual === null && element.hidden) return;
    document.removeEventListener("keydown", handle_keydown);
    tear_down_visual();
    reveal_button.hidden = true;
    element.hidden = true;
  }

  return {
    element,
    activate,
    finish,
    deactivate,
    is_active: () => active_visual !== null,
  };
}
