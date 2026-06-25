import { create_window_sky_visual } from "./window_sky_visual";

// One thinking visual: a calm scene shown during the deferred-reveal wait that quietly settles
// when the reply is ready — the ambient readiness cue (see planning/thinking_time.md). The phase
// drives that change: "thinking" while Soki works, "ready" once the reply waits behind the
// "Show me" gate. A visual is decorative and self-contained.
export type Thinking_visual_phase = "thinking" | "ready";

export interface Thinking_visual {
  readonly element: HTMLElement;
  set_phase(phase: Thinking_visual_phase): void;
  stop(): void;
}

// A category of thinking visual the user can choose between. The icon hints at the category
// without explaining it, and the label exists for assistive technology only: the user is meant to
// discover the distinction, not have it spelled out (planning/thinking_time.md). The semantic
// categories are window / screen / away; only the window visual exists so far.
export interface Thinking_visual_mode {
  readonly id: string;
  readonly hint_icon: string;
  readonly accessible_label: string;
  create(): Thinking_visual;
}

export const thinking_visual_modes: readonly Thinking_visual_mode[] = [
  {
    id: "window",
    hint_icon: "☁",
    accessible_label: "Sky",
    create: create_window_sky_visual,
  },
];

const default_thinking_visual_mode_id = thinking_visual_modes[0].id;

// Resolves a stored mode id to a known one, defaulting when it is unset or no longer recognised
// (e.g. a mode that has since been removed). Kept pure so the default behaviour is easy to test.
export function resolve_known_thinking_visual_mode_id(stored_mode_id: string | null): string {
  const matched = thinking_visual_modes.find((mode) => mode.id === stored_mode_id);
  return matched ? matched.id : default_thinking_visual_mode_id;
}

export function find_thinking_visual_mode(mode_id: string): Thinking_visual_mode {
  return thinking_visual_modes.find((mode) => mode.id === mode_id) ?? thinking_visual_modes[0];
}
