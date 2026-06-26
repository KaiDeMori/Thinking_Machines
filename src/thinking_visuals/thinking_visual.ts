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

// The content a thinking visual may draw on during its run phase, supplied by the host. Each
// provider degrades gracefully — yielding empty or static content rather than throwing — so a visual
// that asks for content it cannot get simply shows its bare frame (see planning/thinking_time.md and
// thinking_visual_content.ts). A visual that needs nothing (clouds in the sky) ignores it.
export interface Thinking_visual_context {
  // The salient words animated typography drifts; an empty list when none can be fetched.
  request_salient_words(): Promise<string[]>;
  // A short, gentle invitation to step away, shown by the away visual.
  request_away_hint(): Promise<string>;
}

// One catalog entry: how to identify it, the icon-only face of its button (a hint, never an
// explanation), an accessible name for assistive technology, and how to bring it to life.
export interface Thinking_visual {
  readonly id: string;
  readonly hint_icon: string;
  readonly accessible_name: string;
  create(context: Thinking_visual_context): Active_thinking_visual;
}
