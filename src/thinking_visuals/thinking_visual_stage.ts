import {
  find_thinking_visual_mode,
  thinking_visual_modes,
  type Thinking_visual,
  type Thinking_visual_phase,
} from "./thinking_visual_modes";
import {
  read_preferred_thinking_visual_mode_id,
  remember_thinking_visual_mode_id,
} from "./thinking_visual_preference";

export interface Thinking_visual_stage {
  readonly element: HTMLElement;
  enter_thinking(): void;
  enter_ready(): void;
  reset(): void;
}

// Hosts the thinking visual through the deferred-reveal wait, plus the small chooser that lets the
// user pick which visual to see. The choice is remembered per user so the previous turn's pick
// becomes the next turn's default (planning/thinking_time.md). The chooser only appears once there
// is more than one visual to choose between — with a single visual there is nothing to choose, so
// showing a lone button would be noise; registering another mode lights it up with no further
// wiring.
export function create_thinking_visual_stage(): Thinking_visual_stage {
  const element = document.createElement("div");
  element.className = "thinking-visual-stage";

  const chooser = document.createElement("div");
  chooser.className = "thinking-visual-chooser";
  chooser.setAttribute("role", "group");
  chooser.hidden = thinking_visual_modes.length < 2;

  const host = document.createElement("div");
  host.className = "thinking-visual-host";

  element.append(chooser, host);

  let current_mode_id = read_preferred_thinking_visual_mode_id();
  let current_phase: Thinking_visual_phase = "thinking";
  let active_visual: Thinking_visual | null = null;

  const choice_buttons = new Map<string, HTMLButtonElement>();
  for (const mode of thinking_visual_modes) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = mode.hint_icon;
    button.setAttribute("aria-label", mode.accessible_label);
    button.setAttribute("aria-pressed", String(mode.id === current_mode_id));
    button.addEventListener("click", () => choose_mode(mode.id));
    choice_buttons.set(mode.id, button);
    chooser.append(button);
  }

  function reflect_choice(): void {
    for (const [mode_id, button] of choice_buttons) {
      button.setAttribute("aria-pressed", String(mode_id === current_mode_id));
    }
  }

  function mount_current_visual(): void {
    active_visual?.stop();
    active_visual = find_thinking_visual_mode(current_mode_id).create();
    active_visual.set_phase(current_phase);
    host.append(active_visual.element);
  }

  function choose_mode(mode_id: string): void {
    if (mode_id === current_mode_id) return;
    current_mode_id = mode_id;
    remember_thinking_visual_mode_id(mode_id);
    reflect_choice();
    // Swap live only while a visual is showing mid-wait; otherwise the next turn picks the new
    // choice up as its default.
    if (active_visual) mount_current_visual();
  }

  return {
    element,
    enter_thinking() {
      current_phase = "thinking";
      mount_current_visual();
    },
    enter_ready() {
      current_phase = "ready";
      if (active_visual) active_visual.set_phase("ready");
      else mount_current_visual();
    },
    reset() {
      active_visual?.stop();
      active_visual = null;
    },
  };
}
