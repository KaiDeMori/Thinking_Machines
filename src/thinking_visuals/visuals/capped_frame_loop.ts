/** How a rendered frame advances the simulation. `time_based` steps by the real time elapsed
 *  since the last rendered frame, so on-screen speed is independent of frame rate. `frame_based`
 *  steps by a fixed nominal amount per rendered frame, so a machine that cannot hold the target
 *  rate runs the world slower but never stutters. */
export type Motion_timing = "time_based" | "frame_based";

export const capped_frames_per_second = 30;

// Lets a frame arriving just short of the target interval still render, so a display whose
// refresh rate does not divide evenly into the cap lands just under the cap instead of
// overshooting it.
const throttle_tolerance_milliseconds = 4;

// Bounds the time_based step across a hitch or a suspended tab, so a long gap never
// teleports the simulation.
const max_step_seconds = 0.05;

export interface Capped_frame_loop {
  set_motion_timing(next: Motion_timing): void;
  dispose(): void;
}

/** A requestAnimationFrame loop throttled to `capped_frames_per_second`, calling `on_step`
 *  once per rendered frame with the simulation step in seconds. The cap roughly halves render
 *  cost, which itself reduces the dropped frames that cause stutter. Switching the motion
 *  timing mid-scene causes no visible jump, because both models step by the same amount at
 *  the moment of the switch. */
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

  function frame(now: number): void {
    if (!running) {
      return;
    }
    frame_handle = requestAnimationFrame(frame);
    const since_last_render = now - last_rendered_time;
    if (has_rendered && since_last_render < target_interval_milliseconds - throttle_tolerance_milliseconds) {
      return;
    }
    // The first rendered frame steps by zero under both models, so a delay between
    // construction and the first frame never jumps the simulation.
    const is_first_render = !has_rendered;
    last_rendered_time = now;
    has_rendered = true;
    const step_seconds = is_first_render
      ? 0
      : motion_timing === "time_based"
        ? Math.min(since_last_render / 1000, max_step_seconds)
        : 1 / capped_frames_per_second;
    on_step(step_seconds);
  }

  frame_handle = requestAnimationFrame(frame);

  return {
    set_motion_timing(next: Motion_timing): void {
      motion_timing = next;
    },
    dispose(): void {
      running = false;
      cancelAnimationFrame(frame_handle);
    },
  };
}
