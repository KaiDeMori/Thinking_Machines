# Cloud worlds — the shared architecture

The as-built architecture behind the tunable cloud worlds: what they share, how they are grounded, stepped, tuned, and styled. The design the person meets (worlds, the shelf, earned intents) lives in `thinking_visuals.md`; the custom-styles feature in `custom_styles_plan.md`; the driver/author vocabulary in `visuals_nomenclature.md`. This doc is the engineering substrate under those.

## The worlds

Three cloud worlds ship in the catalog (`src/thinking_visuals/thinking_visual_catalog.ts`), each a full-viewport scene grounded by the shared meadow:

- `clouds_in_the_sky` — the modes engine (`visuals/clouds_in_the_sky.ts`): the Bliss-style sky with the shipped modes (`shipped_cloud_modes()`). Its settings are `Clouds_in_the_sky_settings` (`Cloud_settings` + `Meadow_settings`).
- `fractal_clouds` — the SVG fractal engine (`visuals/fractal_clouds.ts`): photoreal cloud edges displaced by one whole-sky noise field, rendered through the world's own SVG filters. Settings `Fractal_clouds_settings` (`Fractal_sky_settings` + `Meadow_settings`).
- `fractal_clouds_WebGL` — the WebGL fractal engine (`visuals/fractal_clouds_WebGL.ts`): the same clouds drawn on a GPU with a baked noise texture. Settings `Fractal_clouds_WebGL_settings` (`Fractal_WebGL_sky_settings` + `Meadow_settings`).

The two app-side visuals (`animated_typography`, `away`) are not cloud worlds — they carry no meadow, no panels, and no styles.

## The shared meadow

The hills with growing grass and flowers (`visuals/meadow.ts`) are one component that grounds every cloud world. Its `Meadow_settings` are the flora half of each world's settings type, so a world's settings object is its sky half plus the meadow half. The scene starts at a bare hill; grass grows first and almost imperceptibly, flowers start later and grow slower, and both cap into a stable Completed Scene that outlasts the clearing sky.

Painting runs in a Web Worker (`visuals/meadow_paint_worker.ts`) that owns the flora canvas via `transferControlToOffscreen`, over a small message protocol (`visuals/meadow_paint_protocol.ts`). Because the paint work is off the main thread by construction, meadow growth can never block a world's animation. The flora primitives (blades, flowers, colour jitter) live in `visuals/meadow_flora.ts`, shared with the offline emblem painters.

## The capped frame loop

One loop steps every world (`visuals/capped_frame_loop.ts`), a `requestAnimationFrame` loop throttled to `capped_frames_per_second` (30). It calls `on_step` once per rendered frame with the step in seconds and exposes `last_step_milliseconds()` (the JS share of the frame) for the performance hint.

Two invariants matter. The first rendered frame is a zero step, so the gap between construction and first paint never jumps the simulation. Pause is `set_running(false)` — a hard stop, not a zero step — and resume re-enters through the first-render path, so the paused wall-clock gap never becomes one giant simulation step. Motion timing is either `time_based` (screen speed independent of frame rate) or `frame_based` (a slow machine runs the world slower rather than stuttering).

## The driver/author split and the panels

Each world owns its panels (`panels/world_panels.ts`, `Panel_id = "meadow" | "clouds"`). `M` toggles the Meadow panel, `C` toggles the Clouds panel; the actions panel is visible whenever a settings panel is open. Opening any panel enters Author Mode: the scene completes and the driver halts, every control applies live against the Completed Scene, and spawn-time edits reconcile the population immediately. Scene state is stored when the first panel opens and restored when the last closes.

Controls are declared as data (`Panel_control_definition`: number, checkbox, select, dual-range), each tagged with its panel and a `friendly` flag. `E` toggles the world's expert flag — friendly shows a hand-picked subset, expert the full group — persisted per world in the preference `otis_dio_expert_world_ids` (`read_expert_world_ids` / `write_expert_world_membership`, `src/storage/preference_store.ts`). The actions panel carries the style actions (New / Update; see `custom_styles_plan.md`) and the cloud-authoring aids (the Animate-clouds toggle, default frozen, and Respawn Clouds). Pace — the ramp and growth timing — is module constants, never settings fields.

## The two fractal engines

Both fractal worlds share one population engine (`visuals/fractal_cloud_population_engine.ts`): the spawn/drift/reconcile simulation, the shared cloud geometry (`base_cloud_width` / `base_cloud_height`), and the renderer-agnostic `generate_varied_puffs` layout (percentages of a cloud's own box). The population ramps between an empty and a full sky are fixed constants there, deliberately not settings. Each world adapts that shared layout into its own drawable payload through a `Fractal_cloud_population_adapter`.

They differ only in rendering. `fractal_clouds` draws SVG, displacing the puff silhouettes through one whole-sky noise filter; several field values (the noise bake, the blur) are hardcoded. `fractal_clouds_WebGL` draws on the GPU (`visuals/fractal_cloud_gl_renderer.ts`) against a baked, horizontally wrapping noise texture (`noise_texture_size` = 2048, power-of-two for `REPEAT`); because it was authored from scratch, every value the SVG world hardcoded becomes a real tunable field (`base_frequency_x` / `base_frequency_y`, `noise_seed`, `blur_std_deviation`), which is why `Fractal_WebGL_sky_settings` is a superset of `Fractal_sky_settings`.

## The CSS shadow boundary

Each cloud world encapsulates its whole scene in an open shadow root, so document CSS cannot match inside and the world renders identically in app, gallery, and probe. The domain's sheets travel as `?inline` exports of their owning modules and are injected into the shadow root; they reference no theme tokens and pin the inherited properties on `:host`. Themes are app-only and never reach a world. The full contract and the four CSS domains are in `platform/technology.md` (CSS domains).

## The performance hint

Every cloud world carries an in-scene performance hint (`performance_hint.ts`) — a top-right 🥵 badge with mouseover text, driven by fps/step sampling with hysteresis — and an fps counter (`fps_counter.ts`) for measurement. The sampler is constant-time and allocation-free.

## The WebGL context notice

The WebGL world has one dependency the other worlds lack, and it reports it rather than probing for it. `create_fractal_cloud_gl_renderer` takes an `on_context_state_change` callback and fires it with the `Gl_context_state` it already knows: `ready` or `unavailable` right after its own `getContext("webgl")` request (a context that cannot compile the shaders counts as unavailable), and `lost` from the existing `webglcontextlost` listener. There is no separate WebGL check anywhere — the context request the world makes anyway is the test. The world (`fractal_clouds_WebGL.ts`) answers with a quiet notice card at the top of the sky (`.fractal-clouds__context-notice`, hidden while ready), in the same technical, English-only register as the performance hint, and writes one diagnostics log entry (`log_thinking_visual_notice`). The sky and the meadow keep running under the notice, so a machine without WebGL sees the scene minus the clouds and a sentence saying why, never an error dialog. The shelf button stays unconditional; the world explains itself when chosen.

## The dev gallery and probe

The gallery (`src/dev/thinking_visuals_gallery.ts`) models worlds → settings → scene: worlds are categories, their settings buttons (the shipped styles) start scenes, tuning persists per settings button (`world/style`) across resets and reloads, Reset Scene keeps open panels, and Copy JSON exports the full predefined-settings registry. A bare probe page (`src/dev/fractal_clouds_probe.html`) stays for isolated frame-rate measurement. Both are dev-only and style their own chrome inline.
