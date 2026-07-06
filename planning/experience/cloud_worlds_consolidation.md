# Cloud worlds consolidation — working plan

The consolidation of the lab experiments into the two shipped worlds `clouds_in_the_sky` and `fractal_clouds`, plus the shared meadow. This doc records the decisions and the build state for that work. The feature design (worlds, shelf, styles, the glossary) is `experience/thinking_visuals.md`; the experiments in `src/dev/lab/` are the ground truth for algorithms, values, and defaults.

Rule of the work: experiment code is authoritative. Algorithms and values are lifted as they are, never improved in passing; every deviation is a decision recorded here.

## Decisions

### Scope and strategy

- Infrastructure and the meadow landed in new files. The world replaced the placeholder in place at `visuals/clouds_in_the_sky.ts` (same path and export name; the catalog wraps the factory so the app-facing contract is unchanged). The enhanced engine, its stylesheet, and the whole lab stay untouched — nothing is deleted.
- The placeholder's rule block in `thinking_visuals.css` (theme-variant skies, reduced-motion pause) was outdated and was removed with the placeholder. The world has no theme skies and no reduced-motion behavior; the lab is ground truth.
- Build order: shared infrastructure (seeded RNG, capped frame loop) → meadow module → `clouds_in_the_sky` world → `fractal_clouds` world.
- `dual_range_input.ts` is promoted out of the lab to `src/ui/` as a general UI component; the two lab drivers import it from there.
- The phase buttons of the enhanced-clouds lab driver (Start/Finish/Dispose/Reset/Export) are conceptually superseded and are not carried into the world design.

### The meadow

- Boundary: the meadow is hills + grass + flowers. The sky stays world-owned, because clouds paint between sky and hills (layer order: sky → clouds → hills → flora).
- Home: `src/thinking_visuals/visuals/meadow.ts` — a mountable fragment (hills SVG + flora canvas) that a world composes above its cloud layer.
- Ground truth: `src/dev/lab/enhanced_hills_lab.ts` and `enhanced_hills.html`. The hill paths there are authoritative: the near hill's raised left edge (path start `0,66`) exists so the costly cloud calculations can use a tighter cutoff; the enhanced engine's older path start (`0,73`) is superseded.
- Sizing is container-based (ResizeObserver on the host), not window-based. Consolidation change over the lab, agreed.
- Growth restarts from scratch every time a visual is started. Growth ramp timings are pace — module constants, never style fields.
- Growth performance: sprites are baked once per mount/resize/settings-change with the growth factors excluded — all grown geometry is linear in the two growth scalars (grass scale, flower size), which apply at draw time — so a growth tick is a canvas redraw, never a rebuild. Redraws are wall-clock-gated at the growth interval, so accelerated time scales cannot force a repaint per frame; growth state itself advances with simulation time.
- The growth repaint (≈20 ms of draw calls plus ≈100 ms of browser raster for the full-viewport canvas) is the meadow's entire frame-rate cost. A 1 s redraw interval was rejected by eye — the once-per-second repaint visibly stutters the scene. Built: meadow painting lives in a Web Worker (`visuals/meadow_paint_worker.ts`) that owns the flora canvas via `transferControlToOffscreen`, so painting can no longer block the world by construction — a lagging worker only delays the meadow's next repaint, which imperceptible change absorbs. The main thread keeps crest sampling (needs the DOM), sprite baking, growth state, ResizeObserver, and settings, and holds no 2D context at all; the baked sprites became fully plain data (`visuals/meadow_paint_protocol.ts`): gradients travel as their four quantized colour numbers (the worker rebuilds the per-key gradient cache) and the former draw closures are tagged records — `blade` / `tuft` (blades pre-sorted) / `flower` — in one root_y-sorted array. Messages: the one-time canvas transfer, `scene` (dims, DPR, sprites, and the growth scalars, so painting never depends on message order — sent on build/resize/settings), and `growth` (the two scalars, behind the wall-clock gate); the worker coalesces messages into one repaint per animation frame and owns the bitmap size (a transferred canvas rejects main-thread resizes; the main thread keeps only the CSS size). The redraw interval is back at 0.15 s. `Worker` and `transferControlToOffscreen` are feature-guarded (jsdom has neither; a meadow without a worker paints nothing and crashes nothing). The flowers' formerly draw-time random draws (phase, petal width, center radius, leaf angle) moved to build time so a redraw without a rebuild is stable. A visible-change throttle on the growth posts was tried and reverted: posting rarely bunches the repaint cost into perceptible beats, while the steady 0.15 s cadence reads smooth — the constant cadence is the design. Verified by eye on real hardware.
- The world owns the loop; the meadow is stepped. A world runs one capped frame loop and calls `step(step_seconds)` on the cloud simulation and the meadow alike, so `motion_timing` applies uniformly and Play/Pause is just the step becoming zero — nothing per-subsystem. The meadow's growth-update interval is an internal accumulator inside `step` (pace constant, mirroring the lab's gated loop).
- The meadow API: `create_meadow(initial_settings, seed)` → `{ element, start(), step(), apply_settings(), dispose() }`. `start()` begins growth from zero and doubles as the reset; there is no `finish()` — the completed meadow outlasts the clearing sky.
- `apply_settings` previews the finished look: it snaps the growth scales to the new targets and rebuilds, so paused tuning shows exactly what the style will grow into; growth runs again only via `start()`.
- Growth state lives beside the settings, never inside them (the lab overwrote its config in place); rendering reads the growth scales, targets come from the settings.
- Flowers start at a fixed time after growth begins — the lab's literal formula (`start_at_grass_scale` over the grass rate), independent of the actual grass target.

### Settings

- A world's settings object is flat and complete: the settings of both cloud worlds include all meadow params.
- Meadow field naming keeps the lab's group vocabulary as prefixes (`near_fringe_…`, `far_fringe_…`, `field_…`, `flowers_…`, `grass_height_scale`); no `meadow_` prefix.

### Motion timing

- `motion_timing` and the frame-rate cap (design: `src/dev/lab/animation_timing_considerations.md`) are implemented directly in the new world, not prototyped in the lab first — supersedes that doc's lab-first sequencing.
- The default is `frame_based` — a deliberate divergence from that doc's "`time_based` is the natural default"; slower-not-stuttering is the shipping priority, and a panel can carry the A/B toggle.
- `motion_timing` is not a settings field (it is a rendering-cadence property of the simulation, orthogonal to looks); it is passed into the driver factory and has a live setter.
- The first rendered frame steps by zero under both models, so a delay between mount and the first frame never jumps the simulation.

### Growth targets and the pause model

- The style fields are the growth targets: growth raises the scene from zero toward exactly the values the style holds (`grass_height_scale`, `flowers_size_scale`). The lab's separate growth end values (`animation.grass.max_scale`, `animation.flowers.max_scale`) do not carry over — the style value is the one target.
- Growth speeds (the grass climb rate, the grass scale at which flowers start, the flower opening speed) are pace — module constants.
- Both growths are fixed-rate, lifted from the lab: the grass rate is its ramp scale over its ramp seconds, the flower rate is its end value over its grow seconds. Bigger targets take proportionally longer; no style changes how fast the world breathes.
- While the driver runs, the world is read-only: no control applies live (`experience/thinking_visuals.md` records the same model).
- Pausing activates the controls. "New" mints a custom style from the current settings; "Update" additionally exists when the world was loaded with a user style. In both cases the current settings become the new targets. The naming dialog for "New" is designed later.
- Pause feeds the loop a zero step instead of stopping it — time-scale-zero semantics: the world stays rendered live (paused tuning and respawns show immediately, the readouts keep reporting), and nothing resets on resume; meadow growth restarts only via `start()`. The meadow skips zero steps, so the wall-clock gate cannot re-post unchanged growth to the paint worker. Supersedes the first pass, where pausing stopped the loop and unpausing restarted growth from zero.

### The `clouds_in_the_sky` world

- Composition, back to front: the root element carries the fixed daylight sky gradient; `clouds-scene__sky-clouds` (z-index 1, `isolation: isolate`); the meadow (z-index 2, assigned by the world's stylesheet — the stacking slot the engine's own hills used to hold); the SVG filter definitions.
- Settings types: `Cloud_settings` is `Cloud_mode` without `id` and `label` (identity leaves the settings, per the glossary); `Clouds_in_the_sky_settings extends Cloud_settings, Meadow_settings` — one flat object. Identity lives on the shipped presets: `shipped_cloud_modes()` returns `{ id, label, settings }`, each preset carrying the meadow defaults.
- The app default is the cartoon mode; nothing switches modes in-app until the panel/shelf slice.
- The simulation is lifted verbatim from the enhanced engine with three changes: it is stepped by the world's loop instead of owning a rAF (the loop's step clamp replaces `max_frame_seconds`, same value), `set_mode` became `set_settings`, and the hills markup is gone (the meadow's job).
- The size envelope reads the lifespan the cloud was born with (`envelope_lifespan_seconds`), not the current one — a deliberate deviation from the lab engine: a forced fade-out (population over target, ramp_down) truncates `lifespan_seconds`, and in the lab that rewrite teleports the envelope's life fraction, visibly popping the cloud's size just before it clears. Fade and expiry still follow the truncated lifespan.
- The world carries the same `Respawn clouds` action as `fractal_clouds`, backed by its own `respawn_clouds()` (population replaced from the current settings, placed across the sky, loop untouched).
- A cloud fully beyond the viewport is removed regardless of remaining lifetime. The left exit is the lab rule; the right-side check (beyond the spawn grace line) can only trigger after a viewport shrink, since clouds drift left and spawn exactly on the line — without it a stranded cloud lingers invisibly for minutes while counting toward the population. `fractal_clouds` carries the same right-side rule with its own entry line.
- The world passes its full settings object to the meadow, which structurally reads only its own fields.
- Test harness: `tests/setup.ts` (registered via `setupFiles` in `vite.config.ts`) stubs `ResizeObserver`, which jsdom lacks and the visuals need for construction.
- The world has a `set_time_scale(factor)` control: it multiplies the step fed to simulation and meadow, compressing wall-clock time without touching the pace constants or their relationships. Dev tool today, expert-control candidate later.

### The dev gallery

- `src/dev/thinking_visuals_gallery.html` + `.ts` — a directly callable dev page (explicit vite build input, kept out of `src/dev/lab/` so the lab stays experiments-only).
- Worlds are categories, never scenes by themselves: the strip offers the worlds, selecting one shows its settings buttons (the shipped styles — the four cloud modes, fractal's Natural), and clicking a settings button starts the scene. The first world starts out selected. Non-world visuals from the catalog keep their direct buttons. The overlay mounts with a stubbed visual context (static salient words and away hint; no storage, no API calls). A Finish button plays the reply-arrived moment; Escape leaves the visual as in the app.
- Motion timing (`time_based`/`frame_based`) and time scale (1×/10×/60×) are selectable; choices apply to the running visual and to every visual activated afterwards.
- The controls strip sits in page flow above the visual area, never over it — no compositing over the animated scene and no collision with the world panels; a gallery-scoped rule re-anchors the overlay from the viewport to the visual-area box, so the scene is simply less tall. The strip stays outside the overlay's parent, so the overlay's inert mechanism never touches it.

### The performance hint

- The hint lives in the worlds, not the gallery — the app user only ever sees the scene. Each world mounts a `performance-hint` badge (🥵) in the scene's top-right corner; it fades in while the machine is visibly struggling and carries the explanation as its mouseover title ("That might have been a bit too much for this machine.").
- Detection (`thinking_visuals/performance_hint.ts`): the badge samples the frame cadence from its own `requestAnimationFrame` — the one signal that includes the browser's rendering share, which the step readout cannot see (the GPU-less-VM investigation's lesson) — and averages the loop's step readout alongside. Warn when the rolling ~3 s window falls below 20 fps or the average step exceeds 24 ms; clear with hysteresis (above 26 fps and below 18 ms). Thresholds are module constants below the 30 fps cap, so a healthy machine stays clear on any display refresh rate; after a hidden-tab gap the window refills before judging, so re-entry never fires a false warning.

### The `fractal_clouds` world

- The world follows the counter-drift lab as closely as possible; the entity-simulation borrowings from `clouds_in_the_sky` proved too expensive inside the one whole-sky filter pass and were removed step by step. What remains from the entity model: the phase machine and the seeded spawn bookkeeping. What was removed to match the lab exactly: fades and lifespans (steady-state replacements enter from beyond the right edge and leave to the left; ramp-up and respawn place clouds across the visible sky — the lab's initial placement, since at the shipped drift speeds an entering parade leaves the sky empty for minutes; ramp-down just stops spawning and lets the sky drain), the size envelope, the flip, the depth-coupled drift (now a flat `drift_pixels_per_second`, default 5, times a per-cloud factor 0.6–1.4), bob and churn at 0, layer opacity 1.
- The simulation is a copy inside `visuals/fractal_clouds.ts`, not a shared module: each world stays a self-contained engine. Extraction can be revisited once both worlds are final.
- Structure, back to front: root with the same daylight sky; `fractal-clouds__sky` (z-index 1, clipped to the upper two-thirds — the cut the raised near-hill slope enables); inside it an inline `<svg>` whose `<g>` noise frame carries the `filter` attribute and the wind transform; clouds are `<g>` elements of `<circle>` puffs, placed at screen position minus the wind phase; the meadow (z-index 2).
- The sky renders on the lab's SVG stage. The lab was always benchmarked on SVG; its HTML stage existed only for visual comparison. The first port wrongly shipped the HTML construction (a viewport-sized CSS reference filter on a div), which is far slower than the native SVG filter path — a constant, low frame rate on GPU-less machines. Clouds carry no flip and no size envelope; per-frame placement is translate and fade opacity only, exactly the lab's shape.
- Settings: `Fractal_sky_settings` carries count, scale range, `drift_pixels_per_second`, layer opacity, bob, churn, `noise_drift_pixels_per_second` (the lab's "Noise drift" — the panel label matches the lab vocabulary), `displacement_scale`, `noise_octaves`. No silhouette/turbulence/goo/blend/blur fields, no fades, no lifespans, no birth scale. `Fractal_clouds_settings` extends it with `Meadow_settings`. Base frequency (`0.01 0.014`) and the noise seed (7) are module constants; the period wrap (`256 / 0.01` px) derives from the base frequency.
- Defaults are the lab's operating point: displacement scale 150 on 320×130 px base clouds, cloud count 4, drift 5 px/s, noise drift 4 px/s, octaves 4, bob 0, churn 0, layer opacity 1. The first migration wrongly carried the other world's motion baseline and collapsed the frame rate on GPU-less machines — the one whole-sky filter pass is the entire frame budget, and every extra animated input inside it costs real frame rate; the entity-sim borrowings (fades, lifespans, size envelope, flip, depth-coupled drift) were removed step by step until the per-frame mutations match the lab's exactly.
- The low-frame-rate investigation is resolved: the slow measurements came from the test environment — a GPU-less remote VM with unknown throttling — not from the world. On real hardware (a laptop with an integrated GPU) the world holds 60 fps with 6 clouds at 2000× time scale, meadow included. The investigation still fixed real defects: the wrongly migrated motion baseline, the unconditionally active churn animations inside the filtered subtree, the HTML-stage construction, and the placeholder filter region painting dark noise.
- The diagnostic tools stay: the meadow bisection switch (`fractal_meadow_enabled`, restored to on), the loop's step-duration readout (`last_step_milliseconds` → the world's `read_step_milliseconds`, shown next to the FPS readouts), the gallery's Reset, and the bare probe page `src/dev/fractal_clouds_probe.html?count=N`.
- Tuning workflow: the gallery persists live settings to localStorage per settings button (key `world/style`, snapshotted continuously via the worlds' `read_settings`), and every scene mount restores that button's values merged over its shipped settings — each style tunes independently, and returning to a style resumes its tuned state. Two distinct reset actions: the gallery's Reset remounts the scene (fresh seed, kept settings, open panels kept open — the worlds expose `read_open_panels`/`open_panels` for the remount), and the world's `respawn_clouds` — an action in both worlds' actions panels — replaces the cloud population from the current settings without touching the loop, instant paused-tuning feedback for fields that otherwise only show on newly entering clouds.
- The gallery's Copy JSON button copies every predefined setting of every world as one JSON object keyed `world id → style id → settings` — tuned values where they exist, shipped values where they don't. This is the shape a future settings file would carry; for now it is the raw material for baking dialed-in settings back into the shipped styles.
- The filter def ships with a zero-sized region, which disables rendering until the first simulation step writes the real window; the placeholder region used to paint a small box of raw dark noise at the origin on slow first frames.
- Churn is gated structurally, mirroring the lab's class gate: at churn 0 the puffs carry no CSS animation at all (`data-churn` on the stage). An active transform animation inside the filtered subtree — even at zero amplitude — forces the filter to re-rasterize at the display's full rate, outside the 30 fps cap.
- The filter region is explicit `userSpaceOnUse`, re-windowed every frame to follow the viewport in the frame's sliding space (margin 160 px past the viewport and past the two-thirds cut).
- Entry/exit margins follow the lab's asymmetry: clouds enter 40 px past the right edge and are removed only once fully past the left edge plus 500 px (slightly more conservative than the lab's left-edge test).
- In the catalog as `fractal_clouds` (hint icon `⛅`), created with defaults; the gallery picks it up automatically, and its active interface carries the same `set_settings` / `set_motion_timing` / `set_time_scale` as the other world.

### CSS

- Each world (and the meadow) has its own stylesheet in `src/styles/`, imported by its own module — never by `main.ts`. The scene/filter CSS is intricate and stays encapsulated with its owner.

### Shipped styles

- The shelf ships a small curated list of complete styles per world — no meadow-versus-sky picker. The engine's meadow/sky orthogonality is communicated only in the panels (the Meadow/Clouds split and the expert knob groups), and arbitrary combinations are what custom styles are for.
- The flora looks from the hills lab (Natural / Meadow / Shycadelic) live in `meadow.ts` as `flora_look_settings(id)`; they share the grass and differ in their flowers.
- The locked pairings for `clouds_in_the_sky`: Cartoon|Meadow, Fluffy|Natural, Turbulent|Natural, Gooey|Shycadelic. `fractal_clouds` ships one style (Natural), named after its fine-tuning.

### The shelf

- The shelf lives in `src/thinking_visuals/thinking_visual_shelf.ts` with its own stylesheet, replacing the icon-only row in the conversation page's waiting area — same slot, same visibility (shown while thinking).
- The roster is one cluster per catalog world, in catalog order. The cloud worlds contribute one button per shipped style — `shipped_cloud_modes()`, and the new `shipped_fractal_styles()` in the fractal world, whose Natural style is exactly the world's defaults. A world without styles (`animated_typography`, `away`) is itself a single button, captioned with its accessible name.
- A style button wraps its world factory, bound to the style's settings, into a regular `Thinking_visual`, so the overlay and the catalog are untouched.
- Button images ride the existing PNG→AVIF pipeline, generalized from the single `visual_representations` tree to a list of asset trees: `assets/thinking_visuals/*.png` → `public/thinking_visuals/*.avif` (gitignored), referenced by direct URL. The shelf's image slot is square.
- Every button currently shows the shared `assets/thinking_visuals/Mode_placeholder.png` — clean per-style captures need the in-world controls, so the real images arrive with or after the panel work.

### The panels

- Build order: the panels land first, with the actions panel carrying Play/Pause only; New/Update join with the custom-styles step, whose own design questions (the per-user style store, the naming dialog, scene image capture) are planned then.
- Shared machinery in `src/thinking_visuals/panels/world_panels.ts` with its own stylesheet: it builds the three surfaces (Meadow top-left, Clouds bottom-right, actions top edge centered) inside the world's root element, owns the `M`/`C`/`E` document listeners from mount to dispose, filters controls by the expert flag, and disables every control while the driver runs. Key events from text-like editable targets are ignored so hotkeys never fire while typing in a panel input.
- Control rosters live one module per world beside the machinery, declaring each control's field, label, panel, friendly flag, and range. Ranges (and the hover hints) are lifted from the lab drivers — the authoritative authoring ranges; settings fields the labs never exposed stay style-data-only until a range is authored deliberately. Control kinds: number, checkbox, select, dual range (`src/ui/dual_range_input.ts`).
- The meadow roster is one shared module; the meadow friendly dual range is blades-per-tuft (the flower stem heights have no lab-authored range). Readout scaling constants (base cloud width, fastest drift) are passed into the roster functions by the world, so the rosters never duplicate engine values.
- Panel edits write a working settings copy and call the world's existing `set_settings`; no new plumbing between panel and engine. Both cloud sims additionally apply their layer looks inside `set_settings` (not only per frame, as in the lab engines — a recorded deviation), so paused tuning shows look edits immediately; motion fields take effect from the next step.
- Each settings panel carries a "Pause to edit" note while the driver runs (hardcoded English for now, like the roster labels and the shelf captions — a localisation pass can lift them later).
- The panel look is the enhanced-clouds lab's, ported to the dot — surface, typography, row grids, the dash-aligned min–max readout cells, the 16 px dual-range thumbs and fill colours; only the selectors and the three positions are new. Readouts follow the lab rule (raw values as they are, scaled values rounded to whole units), and the hills lab's per-field formats ride an optional format override in the control definitions. The actions-panel buttons take only layout styling, so they render native in the gallery like the lab and pick up the app's button theme in-app.
- The expert flag is read at panel build and flips locally on `E` even when no user exists (the gallery), persisting only when there is one.
- The frame loop gains `set_running(boolean)`; resuming treats the next frame like the first render (zero step), so a pause never jumps the simulation. The worlds expose `set_running`, and unpausing also restarts meadow growth (the growth-reset-on-unpause decision). Pause state has one owner — the panels component; the world's public `set_running` delegates to it.
- The expert flag is per user and per world: `expert_world_ids` on `Stored_user`, an array of the world ids the user is expert in. `E` toggles the active world's membership and persists immediately.
- Friendly picks (initial, tuned by feel in the gallery): `clouds_in_the_sky` Clouds panel — cloud count, speed, opacity, the turbulence and goo checkboxes, a cloud-size dual range; `fractal_clouds` Clouds panel — cloud count, wind drift, displacement scale, a cloud-size dual range (the group has no booleans); the Meadow panel of both worlds — grass height, tuft count, flower count, flower size, the near/far fringe checkboxes, a flower-stem-height dual range.

## Open questions

- None currently.

## State

- Done: the decisions above; `src/thinking_visuals/visuals/seeded_random.ts`; `src/thinking_visuals/visuals/capped_frame_loop.ts`; `src/thinking_visuals/visuals/meadow.ts` with `src/styles/meadow.css`; `src/ui/dual_range_input.ts` (promoted from the lab); the `clouds_in_the_sky` world at `visuals/clouds_in_the_sky.ts` with `src/styles/clouds_in_the_sky.css`, live in the catalog (cartoon default) and verified in-app; the dev gallery; the `fractal_clouds` world at `visuals/fractal_clouds.ts` with `src/styles/fractal_clouds.css`, live in the catalog.
- `fractal_clouds` is verified in the gallery: lifecycle, drift, wind, and meadow work; look fine-tuning is deliberately deferred to a later stage.
- Done: the shelf at `src/thinking_visuals/thinking_visual_shelf.ts` with `src/styles/thinking_visual_shelf.css`, live on the waiting screen (placeholder button images), with the generalized asset-tree converter; `tsc`, suite, and build green.
- Done: the panels — `src/thinking_visuals/panels/world_panels.ts` with `src/styles/world_panels.css`, the rosters (`meadow_controls.ts`, `clouds_in_the_sky_controls.ts`, `fractal_clouds_controls.ts`), `set_running` on the loop and both worlds, and `expert_world_ids` on `Stored_user`; `tsc`, suite, and build green. Not yet verified by eye.
- Next: verify the panels in the dev gallery and tune the friendly picks by feel. Then the custom-styles step (New/Update on the actions panel, the per-user style store, the naming dialog, scene image capture, the shelf picking up user styles), completing the first visual-worlds slice; with the controls in place, capture the per-style button images and replace the shelf's placeholder.
