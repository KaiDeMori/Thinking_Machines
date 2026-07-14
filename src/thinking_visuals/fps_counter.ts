/** The counter's stylesheet, exported for the worlds to carry into their shadow roots. */
export { default as fps_counter_styles } from "../styles/fps_counter.css?inline";

export interface Fps_counter {
  readonly element: HTMLElement;
  set_active(active: boolean): void;
  dispose(): void;
}

const sample_frame_count = 15;
const max_displayed_fps = 999;

/** A bottom-left readout, sampling only while a panel is open. The digits render as a fixed
 *  three-character, left-padded run in a monospace font, so the badge's footprint never changes
 *  with the digit count — no width or height is ever set on it. */
export function create_fps_counter(): Fps_counter {
  const element = document.createElement("span");
  element.className = "fps-counter";
  element.dataset.active = "false";

  const value = document.createElement("span");
  value.className = "fps-counter__value";
  value.textContent = "0".padStart(3, " ");

  const unit = document.createElement("span");
  unit.className = "fps-counter__unit";
  unit.textContent = "fps";

  element.append(value, unit);

  let frame_handle = 0;
  let window_start_time = 0;
  let frames_in_window = 0;

  function evaluate(now: number): void {
    frame_handle = requestAnimationFrame(evaluate);
    frames_in_window += 1;
    if (frames_in_window < sample_frame_count) return;
    const elapsed_seconds = (now - window_start_time) / 1000;
    const fps = Math.min(Math.round(frames_in_window / elapsed_seconds), max_displayed_fps);
    value.textContent = String(fps).padStart(3, " ");
    window_start_time = now;
    frames_in_window = 0;
  }

  return {
    element,
    set_active(active) {
      element.dataset.active = String(active);
      cancelAnimationFrame(frame_handle);
      if (!active) return;
      window_start_time = performance.now();
      frames_in_window = 0;
      frame_handle = requestAnimationFrame(evaluate);
    },
    dispose() {
      cancelAnimationFrame(frame_handle);
    },
  };
}
