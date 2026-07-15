# Fractal clouds (WebGL) — new world implementation plan

A new thinking-visual world that renders the fractal-clouds effect with a WebGL displacement pass instead of the SVG `feDisplacementMap`. The motivation and approach are in `experience/fractal_clouds_rendering.md`; the proving trial is `src/dev/lab/stutter_trials/webgl_displacement_trial.html`. This is the build plan.

Both fractal worlds ship as separate catalog entries: the existing SVG `fractal_clouds` stays as it is, and this new one — working id `fractal_clouds_WebGL`, name "Fractal clouds (WebGL)", icon `⛅` — is added beside it. The WebGL world is authored from scratch. It inherits no value as final; its point is to expose every parameter as an authoring knob and be tuned fresh.

## Reused unchanged

Everything except the cloud-rendering seam is reused from `create_fractal_clouds`:

- The container: a host `div` with a shadow root holding the stylesheets, a `stage` div, the `meadow.element`, the performance hint, the fps counter, and the panels.
- The `create_capped_frame_loop` (30 fps cap, `frame_based` default, zero first step), stepping the cloud simulation and the meadow uniformly; author mode is a zero step.
- The meadow (`create_meadow`), its full growth lifecycle and layering, and the meadow settings and meadow panel controls.
- The panels harness (`create_world_panels`), the custom-style controller (`begin_save_new`, `begin_edit`), the performance hint, the fps counter.
- The `Active_thinking_visual` contract plus the same extras the classic world exposes (`set_settings`, `read_settings`, `set_motion_timing`, `set_time_scale`, `reset_scene`, `read_scene_state`, `read_step_milliseconds`, `respawn_clouds`, `read_open_panels`, `open_panels`).

## The cloud subsystem

A new `create_fractal_cloud_gl_simulation` honours the same interface as the SVG one, so the container wiring is unchanged: `begin_ramp_up`, `begin_ramp_down`, `set_settings`, `respawn_clouds`, `reconcile_population`, `reset`, `step`, `dispose`. Its constructor takes the `stage`, `seed`, initial settings, and `on_phase_change`; it creates a `<canvas>` in the `stage` and a WebGL context.

### Population and phases

Behaviourally identical to the SVG world, but operating on cloud data rather than per-cloud SVG elements. Carry over the `Sim_phase` machine (`idle`/`ramp_up`/`running`/`ramp_down`/`stopped`), `effective_target`, the ramp interpolation and pace constants, per-cloud drift (`speed_factor` 0.6–1.4), bob, ageing, and the spawn/despawn timing (`cloud_effect_reach_pixels = displacement_scale / 2 + blur reach`). `generate_varied_puffs` is reused. A cloud holds its scale and puff geometry (per-circle centre, radius, per-puff churn phase and period) instead of an SVG node. This logic is shared with the classic world — see Files.

### The sandwich collapses

The SVG world holds clouds still while the noise slides by placing each cloud at `center_x − noise_screen_x` inside a `noise_frame` translated by `+noise_screen_x`. WebGL needs none of that: draw clouds at their real screen positions and sample the noise at `pixel − phase`, where `phase` (= `noise_screen_x`, wrapped by the lattice period) is a float uniform. Per-cloud drift still moves `center_x`, so clouds drift while the field slides — the same effect, no counter-translate.

### Render pipeline, per step

1. Advance `phase` by `noise_drift × delta` (device px), wrapped by the lattice period `256 / base_frequency_x`.
2. Advance the population (drift, bob, age, spawn, despawn).
3. Draw the source: clear the 2D source canvas, draw every cloud's circles sharp at their screen positions (with churn and bob offsets), then one full-canvas blur composite (`blur(blur_std_deviation × dpr px)`) — one blur pass per frame, never per circle. Upload the source canvas as a texture.
4. Draw the quad: one full-screen fragment shader. Per pixel: sample the noise at `pixel − phase` for the offset `(channel − 0.5) × displacement_scale`, gather the cloud texture at `pixel + offset`, output straight alpha. The CSS sky shows through the gaps.

### Baked noise

Bake `feTurbulence` into a power-of-two texture (e.g. 2048), `REPEAT` on S, `CLAMP` on T, `LINEAR`, one texel per device pixel: `type="fractalNoise"`, `baseFrequency = base_frequency_x base_frequency_y` (÷ dpr), `seed = noise_seed`, `numOctaves = noise_octaves`, `stitchTiles="stitch"`. Re-bake whenever any of those four change; everything else is live. Re-baking is free at authoring time, so there is no reason to avoid it.

`stitchTiles="stitch"` keeps the tile seamless under `REPEAT` but snaps the effective base frequency to fit the tile, so an authored base-frequency value is approximate — fine while authoring, settled in the review pass.

## Settings and panel — every value is a knob

This is the crux of the world. It is authored from scratch, so it exposes the whole parameter surface, including the values the SVG world hardcoded. It carries its own settings type and its own panel roster — a superset of the classic world's, not a reuse.

A new sky-settings type (working name `Fractal_WebGL_sky_settings`), then `Fractal_clouds_WebGL_settings = Fractal_WebGL_sky_settings & Meadow_settings`. The fields:

- Noise-bake knobs (a change re-bakes the noise texture): `base_frequency_x`, `base_frequency_y`, `noise_seed`, `noise_octaves`.
- Live knobs (uniform or per-frame draw state): `displacement_scale`, `blur_std_deviation`, `noise_drift_pixels_per_second`, `drift_pixels_per_second`, `churn_pixels`, `bob_min_pixels`, `bob_max_pixels`, `layer_opacity`, `target_cloud_count`, `scale_min`, `scale_max`.

A new panel roster (working name `fractal_clouds_WebGL_panel_controls`) exposes all of them on the Clouds panel, then appends the shared meadow controls. Every slider starts wide-open — generous min/max, a workable step, a provisional default — because nothing is tuned yet.

Fixing some parameters to constants and tightening every slider's min/max/value is a deliberate later authoring-and-review pass, driven by the user. It is out of scope for this build; exposing everything now is what makes that pass possible.

`set_settings` applies the live knobs immediately (a held scene shows edits at once) and re-bakes only when a bake knob changed.

## Layering and styles

- Keep the sky as the `:host` CSS background (radial highlight + five-stop gradient); the canvas is transparent so the sky shows through.
- Keep the upper-two-thirds cut (`clip-path: inset(0 0 calc(100%/3) 0)`) on the cloud stage and the meadow above it at `z-index: 2`. The canvas sits where the SVG stage was.
- Drop the SVG-only rules (`.fractal-clouds__sky-svg`, the churn keyframes, the `data-churn` gate); keep `:host`, `.fractal-clouds__sky`, `.meadow`. `layer_opacity` sets the canvas opacity.

A stylesheet trimmed to those reusable rules is the cleanest.

## Files

- New `visuals/fractal_clouds_WebGL.ts` — the world factory `create_fractal_clouds_WebGL`, structurally the `create_fractal_clouds` container with a canvas stage and `create_fractal_cloud_gl_simulation` in place of the SVG simulation. It defines `Fractal_clouds_WebGL_settings`, its defaults, and its shipped style preset.
- New panel roster `fractal_clouds_WebGL_panel_controls` (the superset above plus the shared meadow controls), in `panels/`.
- New GL renderer (shader program, noise bake, source canvas, draw) — that module or a sibling `fractal_cloud_gl_renderer.ts`.
- New trimmed stylesheet.
- `thinking_visual_catalog.ts` — one added entry `{ id, hint_icon, accessible_name, create }`.
- Shared population/phase engine. Both worlds run the identical population/phase logic and both are permanent, so extract that logic — the phase machine, ramps, target math, drift/bob/age, spawn/despawn timing, `generate_varied_puffs` — into a renderer-agnostic module. Each world supplies a thin renderer (place / add / remove / draw): the SVG world's adapter drives the DOM as today; the WebGL world's records cloud data for the source draw. This touches the classic world, but only to swap its inline logic for the shared engine behind an adapter, covered by its existing tests.

## Feature guard and tests

- No WebGL in jsdom, none on the dev machine. `create_fractal_cloud_gl_simulation` must construct and `step` with a null context: the population advances, the draw is skipped, nothing throws — mirroring the meadow's guard of `Worker` / `OffscreenCanvas`.
- Mirror the classic world's tests: construct, step, apply settings, and dispose all pass under jsdom without a GL context; assert population and phase behaviour, not pixels.

## Watch-items

- Re-bake triggers on the four noise-bake knobs only; guard against a settings change landing mid-bake (the bake is an async `Image` load).
- `stitchTiles` quantizes the effective base frequency to the tile (above).
- Context lifecycle: one context per mount, released in `dispose`; add a `webglcontextlost` handler.
- Resize and DPR: the canvas is sized in device pixels from the `ResizeObserver`; confirm the noise texture height covers the visible band on tall displays and raise it if not.
- The performance hint reads the JS step only and under-reports the GPU draw; the fps counter stays accurate.
- The world renders nothing where WebGL is absent, so its authoring happens on a machine with a GPU.
