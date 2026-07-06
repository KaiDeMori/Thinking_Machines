# Animation timing considerations

## Goal

The clouds animation should read as slow and almost meditative. A slower cloud is acceptable; a stuttering one is not. To that end the render loop runs under a fixed frame-rate cap and supports two motion-timing models, toggleable for A/B comparison. It is prototyped in the lab and then applied to the final visual (`clouds_in_the_sky_enhanced.ts`).

## Motion timing

The setting is named `motion_timing`. It is a rendering-cadence property of the simulation, not a `Cloud_mode` look, and is therefore orthogonal to the visual modes (Cartoon, Fluffy, Turbulent, Gooey).

It has two values, using the established time-based / frame-based animation terminology. That wording is searchable and self-explaining, and it makes the reader stop and consider what each value is based on, which is appropriate because the distinction is not trivial. The same terminology is used throughout, with no second, more metaphoric name for the same thing.

- `time_based` — each frame advances the simulation by the actual time elapsed since the last rendered frame. The on-screen speed stays the same regardless of frame rate, down to the loop's hitch-clamp. This is the model the visual uses today; the cap is the only addition.
- `frame_based` — each rendered frame advances the simulation by a fixed nominal step. Speed is measured per frame, so a machine that cannot sustain the target rate simply runs the world slower, and does so smoothly, with no catch-up jump. This directly encodes the priority that slower is fine and stutter is not.

## The frame-rate cap

`capped_frames_per_second = 30` is applied to both models unconditionally.

It is the frame rate that is capped, never the timing, so the cap stays out of the `motion_timing` type name and is expressed separately as `capped_frames_per_second`. Retuning that number later leaves every identifier honest.

30 is generous for this slow speed domain. The practical gain is that capping roughly halves render cost (SVG filters, blend compositing), which in turn reduces the dropped frames that produce stutter in the first place.

## Why this holds together

At these speeds the fastest cloud drifts on the order of ten pixels per second, so a single frame is a sub-pixel move. Any brief hitch is therefore invisible, and the loop's existing frame-time clamp bounds it further. The result is slow and smooth at once, not a trade-off between the two.

`time_based` is the natural default. On a high-refresh display a 30 fps cap cannot divide evenly into the refresh rate, so rendered frames land at slightly uneven spacing; a per-elapsed-time step absorbs that unevenness and keeps the on-screen speed steady, whereas a fixed step would show it as judder.

The clouds' shape churn is a CSS animation driven by the compositor, so it is unaffected by the cap and stays fully smooth under both models.

## Implementation notes

A small tolerance in the throttle lets a frame that arrives just short of the target interval still render, so a display whose refresh does not divide evenly into the cap lands just under it (for example 144 Hz reaching about 29 fps) rather than overshooting. One consequence: under `frame_based`, world-speed on such displays runs a touch slow (around 0.96×). That is expected, and is part of what the A/B makes visible.

`motion_timing` is passed into the simulation factory (`create_cloud_simulation` / `create_clouds_in_the_sky_enhanced`), defaulted to `time_based` so existing callers stay valid, alongside a live `set_motion_timing` setter. That lets the toggle switch models mid-scene with no remount, and with no visible jump, because both models step by the same amount at the moment of the switch.

The first rendered frame steps by zero under both models, so a delay between construction and the first frame never jumps the simulation.
