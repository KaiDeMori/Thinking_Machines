import "../styles/thinking_visual_overlay.css";
import type {
  Active_thinking_visual,
  Thinking_visual,
  Thinking_visual_context,
} from "./thinking_visual";

export interface Thinking_visual_overlay_config {
  reveal_label: string;
  on_reveal: () => void;
  visual_context: Thinking_visual_context;
  /** Places focus after the overlay closes, given the element focused before the visual opened, in place of returning focus to that element unconditionally — for hosts whose page may have hidden it meanwhile. */
  return_focus?: (previously_focused_element: HTMLElement | null) => void;
}

export interface Thinking_visual_overlay {
  readonly element: HTMLElement;
  activate(visual: Thinking_visual): void;
  finish(): void;
  /** Returns the overlay to the waiting look after finish — for hosts that restart a scene in place instead of activating a fresh one. */
  hide_reveal(): void;
  deactivate(): void;
  is_active(): boolean;
}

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
  // A click into the visual moves focus to nothing; Show me takes it back, so Enter keeps revealing. Moving focus to a control leaves it there.
  reveal_button.addEventListener("blur", (event) => {
    if (event.relatedTarget !== null || !reveal_shown()) return;
    setTimeout(() => {
      if (reveal_shown()) reveal_button.focus();
    }, 0);
  });

  element.append(visual_host, reveal_button);

  function reveal_shown(): boolean {
    return !reveal_button.hidden && !element.hidden;
  }

  let active_visual: Active_thinking_visual | null = null;
  let previously_focused_element: HTMLElement | null = null;
  let saved_document_overflow: string | null = null;

  function lock_document_scrolling(): void {
    if (saved_document_overflow !== null) return;
    saved_document_overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
  }

  function unlock_document_scrolling(): void {
    if (saved_document_overflow === null) return;
    document.documentElement.style.overflow = saved_document_overflow;
    saved_document_overflow = null;
  }

  function handle_keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      deactivate();
    }
  }

  function set_background_inert(make_inert: boolean): void {
    const parent = element.parentElement;
    if (!parent) return;
    for (const sibling of Array.from(parent.children)) {
      if (sibling !== element && sibling instanceof HTMLElement) sibling.inert = make_inert;
    }
  }

  function tear_down_visual(): void {
    active_visual?.dispose();
    active_visual = null;
  }

  function activate(visual: Thinking_visual): void {
    tear_down_visual();
    previously_focused_element =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const created = visual.create(config.visual_context);
    active_visual = created;
    visual_host.append(created.element);
    reveal_button.hidden = true;
    // Shown before the visual starts, so an opening transition has a rendered start state and a measuring visual sees its real size.
    element.hidden = false;
    created.start();
    set_background_inert(true);
    lock_document_scrolling();
    // The mark lets the fixed actions hide themselves: a visual owns the whole viewport, and a transparent one would otherwise show them through.
    document.documentElement.dataset.thinkingVisualActive = "";
    document.addEventListener("keydown", handle_keydown);
  }

  function finish(): void {
    active_visual?.finish();
    reveal_button.hidden = false;
    reveal_button.focus();
  }

  function deactivate(): void {
    if (active_visual === null && element.hidden) return;
    document.removeEventListener("keydown", handle_keydown);
    tear_down_visual();
    reveal_button.hidden = true;
    element.hidden = true;
    set_background_inert(false);
    unlock_document_scrolling();
    delete document.documentElement.dataset.thinkingVisualActive;
    if (config.return_focus) config.return_focus(previously_focused_element);
    else if (previously_focused_element?.isConnected) previously_focused_element.focus();
    previously_focused_element = null;
  }

  return {
    element,
    activate,
    finish,
    hide_reveal() {
      reveal_button.hidden = true;
    },
    deactivate,
    is_active: () => active_visual !== null,
  };
}
