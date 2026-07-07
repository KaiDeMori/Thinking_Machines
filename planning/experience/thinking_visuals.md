# Thinking visuals — worlds, the shelf, and the earned topics

The design for the thinking visuals as a full feature: selectable worlds with tunable styles, user-saved custom styles, and a discovery path that turns tinkering into conversations with Otis. The wait-and-reveal mechanics (deferred reveal, lifecycle contract, quick Haiku call, ambient readiness cue) stay in `thinking_time.md`; this doc covers what the visuals are and how they are chosen, tuned, saved, and understood.

Status: design ahead of code except where marked built. Build order lives in `roadmap_and_milestones.md`.

## Glossary

The single vocabulary, used verbatim across code labels, this doc, and the world realms.

- World — an engine/scene with one settings vocabulary. A world owns its panels and their hotkeys, its watch-time threshold, and whether it has a realm and an earned topic at all.
- Settings — the flat object of a world's engine values (today `Cloud_mode`). Pure look/motion knobs; carries no identity and no pace fields.
- Style — a world's Settings, named (and, when saved, with an image): World + Settings, named = Style. Shipped or user-saved.
- Mode — a style we shipped (cartoon, fluffy, turbulent, gooey). Every mode is a style; not every style is a mode.
- Shelf — the selection UI on the waiting screen: every style is one button, image plus caption; shipped styles clustered by world in a fixed top band, the user's saved styles intermixed in a bottom band.
- Panel — one surface of the in-visual tuning UI, owned by a world. The cloud worlds have three: the Meadow panel (top-left corner), the Clouds panel (bottom-right corner), and the actions panel (top edge, centered).
- Friendly mode / Expert mode — the two levels of a settings panel's controls: friendly is a small hand-picked subset, expert is the full set of the panel's group. One expert flag per world, toggled by `E`, switches all of the world's panels at once and persists per user and world.
- Driver — a world's animation simulation; owns Scene Time and the transport events.
- Pace — ramp-up, ramp-down, and growth timing. Module constants, never style fields.

The driver/author vocabulary — Scene Time, the transport events, Author Mode, and the run-time/spawn-time field categories — lives in `visuals_nomenclature.md`, extending this glossary.

## The worlds

- `clouds_in_the_sky` — the modes engine, today in `src/thinking_visuals/visuals/clouds_in_the_sky_enhanced.ts`: the Bliss-style scene with the four modes. The current `src/thinking_visuals/visuals/clouds_in_the_sky.ts` is a placeholder, removed when this world lands; there is no "classic" mode.
- `fractal_clouds` — the photoreal cloud engine from the lab experiments (counter-drift noise frame, fractal cloud edges; see `src/dev/lab/`). Experiments complete; integration pending; its settings vocabulary is defined during integration.
- `animated_typography` — built, early; gains the shelf/panel treatment later.
- `away` — built; no panel, no styles, no earned topic — it accumulates watch time while nobody watches, by design.
- `starfield` — finished in another workspace; parked.

The meadow: the hills with growing grass and flowers (lab: `src/dev/lab/enhanced_hills.html`) become one shared component grounding both cloud worlds. The scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into a stable, complete scene that outlasts the clearing sky. Change too slow to watch rewards leaving and returning — the same register as the ambient readiness cue.

## The shelf

The shelf replaces the icon-only row on the waiting screen. Every selectable visual is one button — an image with a caption beneath — so selection happens on the waiting screen and the visual itself needs no selection UI. It has two bands: a top band of the shipped styles, clustered by world in fixed order, and a bottom band of the user's saved styles, all worlds intermixed in creation order, with a thin seam between them that appears only once the user has styles. The split freezes the shipped buttons' positions — saving a style only grows the bottom band, never reflows the top — and mixing worlds costs nothing, since each style's world is carried by its emblem. Custom styles are per-user; a saved style's image is its emblem (a 128px thumbnail painted offline from the settings, recognition over fidelity), while shipped buttons use a prepared image.

Built. The shipped styles are the four cloud modes, Fractal's Natural, and one button each for `animated_typography` and `away`; their images are a shared placeholder until per-style emblems replace them (the last thread of the custom-styles slice). Build details: `custom_styles_plan.md` and `cloud_worlds_consolidation.md` (The shelf).

## In-visual tuning

Visuals are UI-less by default. The tuning UI is a set of world-owned panels; for the cloud worlds: the Meadow panel in the top-left corner, the Clouds panel in the bottom-right corner, and the actions panel centered on the top edge (there is more sky than hill to spare). `M` toggles the Meadow panel, `C` toggles the Clouds panel; the actions panel is visible whenever at least one settings panel is open. Panels and hotkeys are world-owned — a world may have other panels, or none at all.

The settings panels show their controls in friendly or expert mode. Friendly mode is a small hand-picked subset per panel: three to five simple value controls (the counts and their like), one or two checkboxes, and one dual range. Expert mode is the full control set of the panel's group, in group order — the friendly controls take their places within the groups, so control positions change between modes; accepted. `E` toggles the world's expert flag for all panels at once; the flag starts off (friendly) and persists per user and per world — `expert_world_ids` on the stored user holds the world ids the user is expert in. Which controls are friendly is tuned by feel per world and recorded once settled; every control declares its panel and whether it is friendly, so moving one is a one-field change.

The actions panel carries the style actions as buttons: New and Update. New mints a custom style from the current settings; Update exists when the world was loaded with a user style. Opening any panel enters Author Mode: the scene completes and the driver halts, and every control applies live — spawn-time edits reconcile the population immediately. The scene state is stored when the first panel opens and restored when the last one closes. The Clouds panel carries the cloud-authoring aids: the Animate-clouds toggle (default frozen; at the Completed Scene the clouds are the only visible motion) and Respawn Clouds (decisions: `cloud_worlds_consolidation.md`, The driver/author split; vocabulary: `visuals_nomenclature.md`).

The pace invariant: pace is module constants and never fields of the style object. Save cannot capture it; no custom style can change how a world breathes.

## Custom styles

Save mints a shelf button: the user names the style, the app captures the image — at the Completed Scene by construction, since saving happens in Author Mode — and the button appears in the world's cluster. Rename and delete exist for user-owned styles only.

One wrapper shape for shipped and saved styles — the wrapper owns identity and provenance, the settings object stays pure engine values. Modes are hard-coded; custom styles live in the per-user IndexedDB store, captured images as blobs in the same namespace. The settings object is exactly the engine's flat mode shape (today `Cloud_mode`), which keeps adding or removing a knob a single change and makes a style one self-contained JSON object.

```json
{
  "style_id": "style_7f3a",
  "world_id": "clouds_in_the_sky",
  "name": "Flowery hill",
  "origin": "user",
  "image_key": "style_image_7f3a",
  "settings": {
    "silhouette": "varied",
    "turbulence": false,
    "goo": false,
    "blend": "normal",
    "target_cloud_count": 9,
    "scale_min": 0.55,
    "scale_max": 1.45,
    "birth_scale_percent": 50,
    "speed_scale": 0.4,
    "blur_pixels": 6,
    "layer_opacity": 0.9,
    "bob_min_pixels": 4,
    "bob_max_pixels": 14,
    "churn_pixels": 3,
    "fade_in_seconds": 6,
    "fade_out_seconds": 6,
    "lifespan_min_seconds": 30,
    "lifespan_max_seconds": 120
  }
}
```

Note what is absent from `settings`: no pace fields — the pace invariant, visible. (`silhouette` picks the cloud shape generator: `symmetric` is the fixed identical-puff layout, the cartoon look; `varied` generates a unique layout per cloud.)

## Watch time and the earned topic-buttons

A per-user `world_watch_time` record accumulates seconds per world: timestamp when the scene is shown, timestamp when it is disposed, the difference added on dispose.

```json
{
  "clouds_in_the_sky": 234,
  "fractal_clouds": 5486,
  "animated_typography": 2451,
  "away": 58
}
```

Each world earns its own topic-button: crossing the world's threshold makes its topic-button appear at the next topic start — a deterministic offer, never in-conversation behavior — and once earned it is shown forever. The maximum number of earned topic-buttons is the number of worlds, fewer in practice since not every world has one. Thresholds are per-world constants living with the world definition, picked by feel. The button labels (of the shape "What about those clouds in the sky?") are authored persona-side, deliberately ambiguous — either fork of the conversation is a good one. Otis is transparent about the measurement when asked: the app counts watch time and said so, understanding over magic.

## The world realms

At most one realm per world — realm existence, like thresholds and panels, is up to the world. The realm mechanism stays untouched: realms remain tool-only, pulled through `read_realm`. When an earned topic-button is clicked, all world-realms are listed in that turn's bundle (via `compose_tool_bundles`), and the topic's authored intent markdown directs Otis: first find out which is meant (the real thing or the visual), and if the visual, read that world's realm before going further. The pull's round-trip folds into the thinking-time beat like every realm pull. Regular conversations never see the world-realms in the roster, so no meta-topic about the app leaks into them.

A world realm is the world's manual: the hotkeys and panels (`M`, `C`, `E`, the actions panel), the settings glossary in the shelf's own vocabulary, the performance playground (which knobs tank the frame rate and why that is a doorway into what fps means), and the internals at surface depth (SVG, filters, seeds). The Fractal Clouds manual carries the fractal doorway — self-similarity, why `fractalNoise` is named that — not just sliders. Manuals are distilled from the lab docs (`src/dev/lab/clouds_in_the_sky_enhanced_experimentation.md` and its satellites) and are Otis-facing, so they need no translation.

## Build order

Two slices, ahead of M5 (see `roadmap_and_milestones.md`): first worlds, shelf, custom styles, and the meadow — pure experience layer, no new Otis machinery; then watch time, earned topic-buttons, and world realms. The `fractal_clouds` integration joins when ripe, independent of both. "Share a sky" (style export/import between users) is parked in `misc/future_ideas.md`.
