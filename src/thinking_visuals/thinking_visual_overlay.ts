import type {
  Active_thinking_visual,
  Thinking_visual,
  Thinking_visual_context,
} from "./thinking_visual";

export interface Thinking_visual_overlay_config {
  // The reveal button's label, owned by the page — the single source for the shared reveal copy.
  reveal_label: string;
  // The shared "Show me" action. The overlay's reveal button and the page's reveal button trigger
  // the very same reveal, so there is only ever one way to reveal a response.
  on_reveal: () => void;
  // The content (salient words, away invitation) the activated visual draws on during its run phase.
  // Built once by the page; each provider reads fresh and degrades gracefully when called.
  visual_context: Thinking_visual_context;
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
// While a visual is open the rest of the page is made inert, so keyboard focus and assistive
// technology stay with the scene that visually owns the viewport rather than leaking to the
// controls hidden behind it; focus returns to where it was when the visual is left.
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
  reveal_button.textContent = config.reveal_label;
  reveal_button.hidden = true;
  reveal_button.addEventListener("click", () => config.on_reveal());

  element.append(visual_host, reveal_button);

  let active_visual: Active_thinking_visual | null = null;
  let previously_focused_element: HTMLElement | null = null;

  function handle_keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      deactivate();
    }
  }

  // Confines focus and assistive technology to the viewport-owning scene by making every sibling
  // of the overlay inert while it is open, and releasing them when it closes.
  function set_background_inert(make_inert: boolean): void {
    const parent = element.parentElement;
    if (!parent) return;
    for (const sibling of Array.from(parent.children)) {
      if (sibling !== element && sibling instanceof HTMLElement) sibling.inert = make_inert;
    }
  }

  function tear_down_visual(): void {
    active_visual?.stop();
    active_visual = null;
  }

  function activate(visual: Thinking_visual): void {
    tear_down_visual();
    previously_focused_element =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const created = visual.create(config.visual_context);
    active_visual = created;
    visual_host.append(created.element);
    created.start();
    created.run();
    reveal_button.hidden = true;
    element.hidden = false;
    set_background_inert(true);
    document.addEventListener("keydown", handle_keydown);
  }

  function finish(): void {
    active_visual?.finish();
    reveal_button.hidden = false;
    // The freshly-appeared reveal is the keyboard's first stop — no hunting behind the scene.
    reveal_button.focus();
  }

  function deactivate(): void {
    if (active_visual === null && element.hidden) return;
    document.removeEventListener("keydown", handle_keydown);
    tear_down_visual();
    reveal_button.hidden = true;
    element.hidden = true;
    set_background_inert(false);
    if (previously_focused_element?.isConnected) previously_focused_element.focus();
    previously_focused_element = null;
  }

  return {
    element,
    activate,
    finish,
    deactivate,
    is_active: () => active_visual !== null,
  };
}
