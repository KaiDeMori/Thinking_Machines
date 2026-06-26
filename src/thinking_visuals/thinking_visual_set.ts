import { create_clouds_in_the_sky_visual } from "./clouds_in_the_sky_visual";

// A thinking visual is a full-viewport scene shown during the deferred-reveal wait. The user opts
// into one (or none) per wait; it never appears on its own. Each visual moves through three phases
// so that even one which needs a model call still appears instantly (see planning/thinking_time.md):
//   start  — synchronous, drawn immediately, waiting on nothing.
//   run    — the wait itself, and the only place slow work (e.g. a quick Haiku call) belongs.
//   finish — the reply has arrived: transition to a rest state. This is the ambient readiness cue;
//            it never reveals the response, it only signals, calmly, that it is here.
// stop tears the visual down when the user leaves it (via "Show me" or ESC).
export interface Active_thinking_visual {
  readonly element: HTMLElement;
  start(): void;
  run(): void;
  finish(): void;
  stop(): void;
}

// One entry in the set: how to identify it, the icon-only face of its button (a hint, never an
// explanation), an accessible name for assistive technology, and how to bring it to life.
export interface Thinking_visual {
  readonly id: string;
  readonly hint_icon: string;
  readonly accessible_name: string;
  create(): Active_thinking_visual;
}

// The set, in a fixed order — the buttons always appear in the same place and the same order.
// Animated typography and away will join here; each is just another entry on this same contract.
export const thinking_visuals: readonly Thinking_visual[] = [
  {
    id: "clouds_in_the_sky",
    hint_icon: "☁",
    accessible_name: "Clouds in the sky",
    create: create_clouds_in_the_sky_visual,
  },
];
