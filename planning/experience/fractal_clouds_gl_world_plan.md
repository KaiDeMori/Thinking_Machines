# Fractal clouds (WebGL) — new world implementation plan

A new thinking-visual world that renders the fractal-clouds effect with a WebGL displacement pass instead of the SVG `feDisplacementMap`. The motivation and the approach are in `experience/fractal_clouds_rendering.md`; the trial that proves it is `src/dev/lab/stutter_trials/webgl_displacement_trial.html`. This doc is the build plan.

The existing `fractal_clouds` world (`visuals/fractal_clouds.ts`) stays as it is. This is a separate world with its own catalog entry; it reuses the shipped settings, panel roster, meadow, loop, and container, and replaces only the cloud-rendering subsystem.

## What the world already gives us, reused unchanged

The world is a container with the cloud rendering behind one seam. Everything except that seam is reused:

- The container shape in `create_fractal_clouds`: a host `div` with a shadow root that holds the stylesheets, a `stage` div, the `meadow.element`, the performance hint, the fps counter, and the panels.
- The single `create_capped_frame_loop` (30 fps cap, `frame_based` default, zero first step) stepping the cloud simulation and the meadow uniformly; author mode is a zero step.
- The flat settings type `Fractal_clouds_settings` (`Fractal_sky_settings` + `Meadow_settings`), `default_fractal_clouds_settings`, and `fractal_clouds_panel_controls` — imported as-is.
- The meadow (`create_meadow`), its growth lifecycle (`start`, `step`, `apply_settings`, `complete_growth`, `restore_growth`, `read_growth_elapsed_seconds`, `read_growth_complete`, `dispose`), and its layering above the clouds.
- The panels, custom-style controller (`begin_save_new`, `begin_edit`), performance hint, and fps counter.
- The `Active_thinking_visual` contract and the `Active_fractal_clouds` extras (`set_settings`, `read_settings`, `set_motion_timing`, `set_time_scale`, `reset_scene`, `read_scene_state`, `read_step_milliseconds`, `respawn_clouds`, `read_open_panels`, `open_panels`).

The meadow is a self-contained DOM layer (hills SVG + worker-painted flora canvas) and does not know how the clouds beneath it are drawn, so it needs no change.

## The one new part: the WebGL cloud subsystem

Replace `create_fractal_cloud_simulation` with `create_fractal_cloud_gl_simulation`, honouring the same interface so the container wiring is unchanged: `begin_ramp_up`, `begin_ramp_down`, `set_settings`, `respawn_clouds`, `reconcile_population`, `reset`, `step`, `dispose`.

Its constructor takes the `stage` element, the `seed`, the initial settings, and the `on_phase_change` callback (no `noise_frame` / `filter_element` — those were SVG). It creates a `<canvas>` inside the `stage` and a WebGL context.

### Cloud population and phases — reimplemented against data, not the DOM

The population and phase logic is identical in behaviour but must operate on cloud data, because there is no per-cloud SVG element. Carry over exactly:

- The `Sim_phase` machine (`idle` / `ramp_up` / `running` / `ramp_down` / `stopped`), `effective_target`, the ramp interpolation, and the pace constants `start_ramp_seconds` / `finish_ramp_seconds`.
- Per-cloud motion: `center_x -= drift_pixels_per_second × speed_factor × delta` with `speed_factor` in 0.6–1.4; `age_seconds`; bob as `bob_amplitude × sin(age × bob_angular_speed + bob_phase)`.
- Spawn/despawn: entering clouds start just past the right edge (`view_width + half_width + reach + birth spread`); despawn once fully past either edge by `cloud_effect_reach_pixels = displacement_scale / 2 + 18`. Author-mode `respawn` / `reconcile` place clouds across the visible sky.
- `generate_varied_puffs` is reused verbatim (returns `Puff_spec[]`). The shade puff fills `#bed0e2` at 0.5 alpha, the rest `#ffffff`.

The cloud record changes: instead of `element: SVGGElement`, a cloud holds its scale and its puff geometry (per-circle centre and radius, plus per-puff churn phase/duration), enough to draw it into the source canvas each frame.

### The sandwich collapses

The SVG version keeps clouds still while the noise slides by placing each cloud at `center_x − noise_screen_x` inside a `noise_frame` that translates by `+noise_screen_x`. In WebGL this is unnecessary: draw the clouds at their real screen positions, and sample the noise at `pixel − phase`. `phase` (= `noise_screen_x`, wrapped by the lattice period) is a float uniform. Per-cloud drift still moves `center_x` as before, so clouds drift while the field slides — the intended effect, without the counter-translate.

### The render pipeline, per step

1. Advance `phase` by `noise_drift_pixels_per_second × delta` (in device px), wrapped by the lattice period `256 / 0.01`.
2. Advance the population (drift, bob, age, spawn, despawn) as above.
3. Draw the source: clear the source 2D canvas, draw every cloud's circles sharp at their screen positions (with churn and bob offsets), then one full-canvas `blur(6 × dpr px)` composite (draw the sharp layer once through the blur, never per circle — this is the perf-critical rule from the trial). Upload the source canvas as a texture.
4. Draw the quad: one full-screen fragment shader. Per pixel: sample the noise at `(pixel − phase)` for the offset `(channel − 0.5) × displacement_scale`, then gather the cloud texture at `pixel + offset`. Output straight alpha; the CSS sky shows through the transparent gaps.

### Baked noise

Bake the exact `feTurbulence` field once into a power-of-two texture (2048), `REPEAT` on S, `CLAMP` on T, `LINEAR`, one texel per device pixel: `type="fractalNoise"`, `baseFrequency` `0.01 0.014` divided by dpr, `seed="7"`, `numOctaves` = `noise_octaves`, `stitchTiles="stitch"`. The field is the same for every instance except `numOctaves`, so re-bake only when `noise_octaves` changes; `seed` and `baseFrequency` are fixed. (`REPEAT` requires a power-of-two texture in WebGL 1.)

### Settings — live vs baked

- Live (uniform or per-frame draw state): `displacement_scale` (shader scale, also feeds `reach`), `noise_drift_pixels_per_second` (phase rate), `drift_pixels_per_second`, `churn_pixels`, `bob_*`, `layer_opacity` (canvas opacity), `target_cloud_count`, `scale_min` / `scale_max`.
- Baked (re-bake the noise texture on change): `noise_octaves` (panel range 1–6).

`set_settings` applies the live fields immediately (so a held scene shows edits at once) and triggers a re-bake only when `noise_octaves` differs from the applied value — the analogue of the SVG version's `apply_layer_styles` guarded writes.

### Churn moves into the source draw

Churn is currently a CSS keyframe on the puff circles (`fractal-clouds-churn`, a per-puff diamond of `--cloud-churn` offsets, duration 4–9 s, delay 0–9 s), gated `on`/`off` because an active transform inside the filtered subtree forced the SVG filter to re-rasterise. In WebGL there is no such gate: reproduce the same per-circle wall-clock offset (same amplitude and per-puff period spread) directly in the source draw. `churn_pixels = 0` simply means no offset.

## Layering and styles

- Keep the sky exactly as it is: the `:host` CSS background (radial highlight + five-stop gradient). Make the WebGL canvas transparent so the sky shows through — no sky in the shader, least disruption.
- Keep the upper-two-thirds cut (`clip-path: inset(0 0 calc(100%/3) 0)`) on the cloud stage and the meadow at `z-index: 2` above it. The canvas sits where the SVG stage was.
- Drop the SVG-only rules: `.fractal-clouds__sky-svg`, the `fractal-clouds-churn` keyframes, and the `data-churn` gate. Keep `:host`, `.fractal-clouds__sky` (position/clip/opacity), and `.meadow`.
- `layer_opacity` sets the canvas (or stage) opacity, as `apply_layer_styles` does today.

A new stylesheet trimmed from `fractal_clouds.css` is the cleanest; the reusable rules are `:host`, `.fractal-clouds__sky`, `.meadow`.

## Files

- New: `visuals/<world>.ts` — the world factory `create_<world>` returning `Active_thinking_visual` (plus the same extras as `Active_fractal_clouds`). Structurally a copy of `create_fractal_clouds` with the SVG stage markup replaced by a canvas and `create_fractal_cloud_gl_simulation` wired in place of `create_fractal_cloud_simulation`. It imports and reuses `Fractal_clouds_settings`, `default_fractal_clouds_settings`, and `fractal_clouds_panel_controls` from `fractal_clouds.ts`; the meadow; the loop; the panels; the hint; the fps counter; and the custom-style controller.
- New: the GL renderer — the shader program, the noise bake, the source canvas, and the draw call. Keep it in the world module or a sibling `fractal_cloud_gl_renderer.ts`; the population/phase state machine lives in the simulation alongside it.
- New: the trimmed stylesheet (or reuse `fractal_clouds.css` and drop the SVG rules at build time by importing a new file).
- Touch: `thinking_visual_catalog.ts` — add one entry `{ id, hint_icon, accessible_name, create: () => create_<world>() }`.

The population/phase logic is deliberately reimplemented in the new simulation rather than shared with `fractal_clouds.ts`, to keep the shipped SVG world untouched and let the two diverge (WebGL can afford churn and bob that the SVG filter throttles). Extracting a shared engine is a later option if a third consumer appears, not now.

## Feature guard and tests

- No WebGL in jsdom, and none on the dev machine. `create_fractal_cloud_gl_simulation` must construct and `step` with a null context: the population advances, the draw is skipped, nothing throws. This mirrors the meadow's guard of `Worker` / `transferControlToOffscreen` (a meadow without a worker paints nothing and crashes nothing).
- Mirror the existing world tests: constructing the world, stepping it, applying settings, and disposing must all pass under jsdom with no GL context. Assert the population and phase behaviour (which is context-independent), not pixels.

## Watch-items

- Re-bake on `noise_octaves` only; every other setting is live. The bake is async (an `Image` load of the serialised SVG); guard against a settings change mid-bake.
- Context lifecycle: one context per mount, created on mount, released in `dispose` (which already disposes the meadow, loop, panels, hint, fps). Add a `webglcontextlost` handler.
- Resize and DPR: the canvas is sized in device pixels from the `ResizeObserver` (as the SVG sim reads `contentRect`). The 2048 noise texture covers 2048 device px vertically; on taller displays the top-clamped band is off-screen under the two-thirds cut, so it is not visible — confirm on the target display, and raise the texture height if needed.
- Perf hint reads `loop.last_step_milliseconds()` (the JS step), which does not include the GPU draw; it will under-report, as `cpu_ms` did in the trial. The rAF fps counter stays accurate.
- Dev-machine authoring: the world renders nothing where WebGL is absent, so tuning it happens on a machine with a GPU.

## Open decisions for the user

- The world's `id`, `accessible_name`, and `hint_icon`.
- Whether both fractal-cloud worlds stay in the catalog long-term, or the WebGL one eventually supersedes the SVG one.
- Whether to raise the shipped defaults now that churn and bob are cheap (they default to zero because the SVG filter re-rasterised on any animated input inside it — a constraint the WebGL path removes). The panel also caps `noise_octaves` at 6; the tuned look wants 9, which is a one-line range change plus a re-tune.
