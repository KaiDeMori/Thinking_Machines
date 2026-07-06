# Cloud worlds consolidation — working plan

The consolidation of the lab experiments into the two shipped worlds `clouds_in_the_sky` and `fractal_clouds`, plus the shared meadow. This doc records the decisions and the build state for that work. The feature design (worlds, shelf, styles, the glossary) is `experience/thinking_visuals.md`; the experiments in `src/dev/lab/` are the ground truth for algorithms, values, and defaults.

Rule of the work: experiment code is authoritative. Algorithms and values are lifted as they are, never improved in passing; every deviation is a decision recorded here.

## Decisions

### Scope and strategy

- Everything lands in new files. The placeholder `clouds_in_the_sky.ts`, the enhanced engine, and the lab pages stay untouched until the new world is complete and verified; then the catalog re-points, the placeholder is removed, and the disposition of `clouds_in_the_sky_enhanced.ts` and the lab that imports it is decided.
- Build order: shared infrastructure (seeded RNG, capped frame loop) → meadow module → `clouds_in_the_sky` world → `fractal_clouds` world.

### The meadow

- Boundary: the meadow is hills + grass + flowers. The sky stays world-owned, because clouds paint between sky and hills (layer order: sky → clouds → hills → flora).
- Home: `src/thinking_visuals/visuals/meadow.ts` — a mountable fragment (hills SVG + flora canvas) that a world composes above its cloud layer.
- Ground truth: `src/dev/lab/enhanced_hills_lab.ts` and `enhanced_hills.html`. The hill paths there are authoritative: the near hill's raised left edge (path start `0,66`) exists so the costly cloud calculations can use a tighter cutoff; the enhanced engine's older path start (`0,73`) is superseded.
- Sizing is container-based (ResizeObserver on the host), not window-based. Consolidation change over the lab, agreed.
- Growth restarts from scratch every time a visual is started. Growth ramp timings are pace — module constants, never style fields.

### Settings

- A world's settings object is flat and complete: the settings of both cloud worlds include all meadow params.
- Meadow field naming keeps the lab's group vocabulary as prefixes (`near_fringe_…`, `far_fringe_…`, `field_…`, `flowers_…`, `grass_height_scale`); no `meadow_` prefix.

### Motion timing

- `motion_timing` and the frame-rate cap (design: `src/dev/lab/animation_timing_considerations.md`) are implemented directly in the new world, not prototyped in the lab first — supersedes that doc's lab-first sequencing.
- The default is `frame_based` — a deliberate divergence from that doc's "`time_based` is the natural default"; slower-not-stuttering is the shipping priority, and the friendly panel can carry the A/B toggle.
- `motion_timing` is not a settings field (it is a rendering-cadence property of the simulation, orthogonal to looks); it is passed into the driver factory and has a live setter.
- The first rendered frame steps by zero under both models, so a delay between mount and the first frame never jumps the simulation.

### Growth targets and the pause model

- The style fields are the growth targets: growth raises the scene from zero toward exactly the values the style holds (`grass_height_scale`, `flowers_size_scale`). The lab's separate growth end values (`animation.grass.max_scale`, `animation.flowers.max_scale`) do not carry over — the style value is the one target.
- Growth speeds (the grass climb rate, the grass scale at which flowers start, the flower opening speed) are pace — module constants.
- While the driver runs, the world is read-only: no control applies live. This supersedes the "look-driven sliders apply live" line in `experience/thinking_visuals.md` for the cloud worlds; that doc is reconciled when the panel work lands.
- Pausing activates the controls. "New" mints a custom style from the current settings; "Update" additionally exists when the world was loaded with a user style. In both cases the current settings become the new targets. The naming dialog for "New" is designed later.
- Unpausing resets the growth driver to zero — the simple first pass, kept if it feels right.

### CSS

- Each world (and the meadow) has its own stylesheet in `src/styles/`, imported by its own module — never by `main.ts`. The scene/filter CSS is intricate and stays encapsulated with its owner.

## Open questions

- Meadow module API — the next design discussion: factory shape, settings application, growth driver interface.
- Flower growth speed once the style value is the target: fixed duration (the lab formula with the target substituted — every style reaches full bloom in the same time) versus fixed rate (the lab's effective speed — bigger targets take proportionally longer). Grass is fixed-rate in the lab.
- The shipped styles for `clouds_in_the_sky`: how the four cloud modes combine with the flora looks (Natural / Meadow / Shycadelic).
- The settings type name for the world once the meadow fields fold in (today `Cloud_mode`).
- `fractal_clouds` settings vocabulary — defined during its integration, per the design doc.

## State

- Done: the decisions above; `src/thinking_visuals/visuals/seeded_random.ts`; `src/thinking_visuals/visuals/capped_frame_loop.ts`.
- Next: meadow module API design.
