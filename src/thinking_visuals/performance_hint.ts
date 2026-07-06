/** The hint's stylesheet, exported for the worlds to carry into their shadow roots. */
export { default as performance_hint_styles } from "../styles/performance_hint.css?inline";

/** The world's second strain signal: the loop's step readout, complementing the frame cadence
 *  the hint samples itself. */
export interface Performance_hint_config {
  read_step_milliseconds(): number;
}

export interface Performance_hint {
  readonly element: HTMLElement;
  dispose(): void;
}

// Sustained-strain detection with hysteresis: a single hitch never shows the badge and a
// marginal machine never flickers it. The cadence thresholds sit below the world's frame-rate
// cap, so a healthy machine stays clear on any display refresh rate.
const sample_window_seconds = 3;
const warn_below_frames_per_second = 20;
const clear_above_frames_per_second = 26;
const warn_above_step_milliseconds = 24;
const clear_below_step_milliseconds = 18;

// A gap this long between frames is a suspension (hidden tab, sleeping machine), not strain;
// even a badly struggling scene renders far more often than this.
const suspension_gap_milliseconds = 1000;

/** A quiet 🥵 in the scene's top corner while the machine is visibly struggling, with the
 *  explanation on mouseover. The frame cadence is measured from requestAnimationFrame itself —
 *  the one signal that includes the browser's rendering share, which step timings cannot see.
 *  The per-frame work is two counter updates; the verdict runs once per window. */
export function create_performance_hint(config: Performance_hint_config): Performance_hint {
  const element = document.createElement("span");
  element.className = "performance-hint";
  element.textContent = "🥵";
  element.title = "That might have been a bit too much for this machine.";
  element.dataset.active = "false";

  let frame_handle = 0;
  let last_frame_time = 0;
  let window_start_time = 0;
  let frames_in_window = 0;
  let step_milliseconds_sum = 0;

  function restart_window(now: number): void {
    window_start_time = now;
    frames_in_window = 0;
    step_milliseconds_sum = 0;
  }

  function evaluate(now: number): void {
    frame_handle = requestAnimationFrame(evaluate);
    const frame_gap = now - last_frame_time;
    last_frame_time = now;
    if (frame_gap > suspension_gap_milliseconds) {
      restart_window(now);
      return;
    }
    frames_in_window += 1;
    step_milliseconds_sum += config.read_step_milliseconds();
    const elapsed_seconds = (now - window_start_time) / 1000;
    if (elapsed_seconds < sample_window_seconds) {
      return;
    }

    const frames_per_second = frames_in_window / elapsed_seconds;
    const average_step_milliseconds = step_milliseconds_sum / frames_in_window;
    restart_window(now);

    const active = element.dataset.active === "true";
    const strained =
      frames_per_second < warn_below_frames_per_second || average_step_milliseconds > warn_above_step_milliseconds;
    const relaxed =
      frames_per_second > clear_above_frames_per_second && average_step_milliseconds < clear_below_step_milliseconds;
    if (!active && strained) {
      element.dataset.active = "true";
    } else if (active && relaxed) {
      element.dataset.active = "false";
    }
  }
  frame_handle = requestAnimationFrame(evaluate);

  return {
    element,
    dispose() {
      cancelAnimationFrame(frame_handle);
    },
  };
}
