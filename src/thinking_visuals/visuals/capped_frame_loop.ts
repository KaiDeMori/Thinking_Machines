/** How a rendered frame advances the simulation: by real elapsed time (screen speed independent
 *  of frame rate) or by a fixed nominal step (a slow machine runs the world slower, never
 *  stuttering). */
export type Motion_timing = "time_based" | "frame_based";

export const capped_frames_per_second = 30;

// Lets a frame arriving just short of the target interval render, so refresh rates that do not
// divide evenly into the cap land just under it instead of overshooting.
const throttle_tolerance_milliseconds = 4;

// Bounds the time_based step across a hitch or a suspended tab.
const max_step_seconds = 0.05;

export interface Capped_frame_loop {
  set_motion_timing(next: Motion_timing): void;
  set_running(next: boolean): void;
  /** Duration of the most recent `on_step` call — the JS share of a frame, as opposed to the
   *  browser's rendering share, which this loop cannot see. */
  last_step_milliseconds(): number;
  dispose(): void;
}

/** A requestAnimationFrame loop throttled to `capped_frames_per_second`, calling `on_step` once
 *  per rendered frame with the simulation step in seconds. */
export function create_capped_frame_loop(
  on_step: (step_seconds: number) => void,
  initial_motion_timing: Motion_timing = "frame_based",
): Capped_frame_loop {
  const target_interval_milliseconds = 1000 / capped_frames_per_second;
  let motion_timing = initial_motion_timing;
  let running = true;
  let frame_handle = 0;
  let last_rendered_time = 0;
  let has_rendered = false;
  let last_step_duration_milliseconds = 0;

  function frame(now: number): void {
    if (!running) {
      return;
    }
    frame_handle = requestAnimationFrame(frame);
    const since_last_render = now - last_rendered_time;
    if (has_rendered && since_last_render < target_interval_milliseconds - throttle_tolerance_milliseconds) {
      return;
    }
    // A zero first step, so the delay between construction and the first frame never jumps
    // the simulation.
    const is_first_render = !has_rendered;
    last_rendered_time = now;
    has_rendered = true;
    const step_seconds = is_first_render
      ? 0
      : motion_timing === "time_based"
        ? Math.min(since_last_render / 1000, max_step_seconds)
        : 1 / capped_frames_per_second;
    const step_started = performance.now();
    on_step(step_seconds);
    last_step_duration_milliseconds = performance.now() - step_started;
  }

  frame_handle = requestAnimationFrame(frame);

  return {
    set_motion_timing(next: Motion_timing): void {
      motion_timing = next;
    },
    last_step_milliseconds(): number {
      return last_step_duration_milliseconds;
    },
    set_running(next: boolean): void {
      if (running === next) return;
      running = next;
      if (next) {
        // Resuming re-enters through the first-render path, so the pause gap never becomes
        // a simulation step.
        has_rendered = false;
        frame_handle = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(frame_handle);
      }
    },
    dispose(): void {
      running = false;
      cancelAnimationFrame(frame_handle);
    },
  };
}
