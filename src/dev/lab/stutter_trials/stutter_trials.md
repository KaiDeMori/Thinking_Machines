# Fractal-clouds stutter trials

Goal: settle, cleanly and by construction, why the fractal-clouds churn stutters at the shipped slow drift yet runs fluid at 10× speed, when frame rate and average frame delta look constant. The page for this is `stutter_trials.html`.

## The observation under test

At `time_scale = 1` the whole-sky turbulence churn reads as a stutter — the field appears to hold, then jump. At `time_scale = 10` the same field is fluid. Frame rate and mean delta are steady in both. So the cause is not raw frame rate.

## Two theories, and why 10× cannot decide between them

The trial exists because two different mechanisms both predict "stutters slow, smooth fast," so the 10× observation on its own is not evidence for either.

T1 — spatial (device-pixel) quantization. The noise's on-screen motion is a rigid translate of the finished filter raster (see the fact base below). If the compositor snaps that translate to the device-pixel grid, the field advances one device pixel at a time: it holds for about `renders_per_second / (drift × device_pixel_ratio)` frames, then jumps a whole pixel. `feDisplacementMap` at scale 200 turns that one-pixel step into a large whole-field shift. Fast drift crosses a device pixel every frame or two, so the steps vanish into the motion.

T2 — timing (uneven simulation delta). Under the `time_based` model a frame advances the simulation by the actual elapsed time. On a high-refresh display a non-dividing frame cap spaces rendered frames unevenly, so the field advances by uneven amounts per frame — judder — even though the average delta is constant. Fast drift dwarfs the unevenness, so it too smooths out. This is the mechanism already described in `animation_timing_considerations.md`.

The discriminator is a fixed timestep. Under a perfectly uniform per-frame delta, T2's unevenness is gone by construction while T1 is untouched. So: fixed timestep still stutters ⇒ T1; fixed timestep is smooth and only real-delta stutters ⇒ T2.

## What the page isolates

- The source (bars or one cloud) is held stationary on screen, so the only moving thing is the noise churn. This removes cloud drift and its own rounding as confounds — the stutter, if present, is the noise field alone.
- Timestep toggle: `fixed 1/60` advances the noise by exactly the same amount every render; `real` uses the clamped rAF delta, as production does. The `dt` readout reports min/max/mean so the uniformity of fixed mode is visible, not assumed.
- Frame cap toggle: `none` or `30 fps`, mirroring the shipped capped loop, so T2 can be provoked or removed.
- Step one frame advances a single fixed step while paused, so the number of frames the field holds between jumps can be counted rather than eyeballed.
- Two lamps pulse on the two predicted quanta — an integer device pixel and an integer CSS pixel of the field's screen phase. They differ only when the device-pixel ratio is not one, which is what tells a device-pixel step apart from a CSS-pixel one.

## Prove / disprove criteria

Set noise drift low (the shipped value is 3), displacement 200, octaves 6, source drift off, timestep fixed.

- T1 confirmed: the fray pattern holds pixel-identical for several frames, then jumps, and each jump coincides with the red device-px lamp. Single-stepping shows the hold length matching the predicted `renders_per_second / (drift × device_pixel_ratio)`. Raising drift shortens the hold proportionally and smooths the motion; this reproduces the 10× observation with drift as the only variable. On a display with device-pixel ratio above one, the jumps track the red device lamp, not the green CSS lamp.
- T1 disproved: under fixed timestep the field advances a little every frame with no multi-frame hold. Then the stutter is not spatial; switch to real timestep and see whether the judder appears only there.
- T2 confirmed: fixed timestep is smooth, real timestep judders, and the `dt` min/max spread under real timestep is wide (uneven frames). The 30 fps cap on a non-dividing display should make this worst.
- Neither: if fixed timestep is smooth and real timestep is also smooth at the shipped drift, the reported stutter is not reproduced here and the isolation is missing something in the real world (cloud drift, the meadow, or compositor load) — widen the trial before drawing a conclusion.

## Verified fact base this rests on

Established in `counter_drift_noise_frame.md` and `turbulence_churn_flipping_glitch.md`, checked against spec and Skia/Blink source, not agent claims:

- With `stitchTiles="noStitch"`, feTurbulence noise is a pure function of the filtered element's local space; the filter region only crops it and Skia ignores the region's x/y offset. So re-windowing the region per frame cannot move or step the noise — the earlier "region-x snapping" idea is excluded here.
- The filter is applied first and the element's own transform second, so the noise frame's translate moves the finished noise raster rigidly. That translate is the churn's on-screen motion, and whether the compositor snaps it to the device grid is exactly what T1 asks.
- The field is exactly periodic every `256 / baseFrequency` user units, so the "jump one noise period" button teleports it invisibly — a control that confirms nothing else is drifting.

## Files

- `stutter_trials.html` — the standalone trial: the shipped chain, the sandwich, the timestep and cap toggles, single-step, the crossing lamps, and the `dt` and phase readouts.
- Related prior art: `counter_drift_noise_frame_lab.html` (the mechanism), `bistable_glitch_hypothesis_test.html` (the stitch-size glitch, a different cause), `svg_noise_anchor_probe.html` (noise anchoring), `animation_timing_considerations.md` (the timing model behind T2).
