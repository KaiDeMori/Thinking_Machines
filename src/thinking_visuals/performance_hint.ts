import "../styles/performance_hint.css";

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

/** A quiet 🥵 in the scene's top corner while the machine is visibly struggling, with the
 *  explanation on mouseover. The frame cadence is measured from requestAnimationFrame itself —
 *  the one signal that includes the browser's rendering share, which step timings cannot see. */
export function create_performance_hint(config: Performance_hint_config): Performance_hint {
  const element = document.createElement("span");
  element.className = "performance-hint";
  element.textContent = "🥵";
  element.title = "That might have been a bit too much for this machine.";
  element.dataset.active = "false";

  const samples: Array<{ time: number; step_milliseconds: number }> = [];
  let frame_handle = 0;

  function evaluate(now: number): void {
    frame_handle = requestAnimationFrame(evaluate);
    samples.push({ time: now, step_milliseconds: config.read_step_milliseconds() });
    const cutoff = now - sample_window_seconds * 1000;
    while (samples.length > 0 && samples[0].time < cutoff) {
      samples.shift();
    }
    // A hidden tab stops the sampler and empties the window on return; judging only a filled
    // window means re-entry can never fire a false warning.
    const elapsed_seconds = samples.length > 1 ? (now - samples[0].time) / 1000 : 0;
    if (elapsed_seconds < sample_window_seconds / 2) {
      return;
    }
    const frames_per_second = (samples.length - 1) / elapsed_seconds;
    let step_sum = 0;
    for (const sample of samples) {
      step_sum += sample.step_milliseconds;
    }
    const average_step_milliseconds = step_sum / samples.length;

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
