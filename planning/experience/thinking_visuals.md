# Thinking visuals — worlds, the shelf, and the earned topics

The design for the thinking visuals as a full feature: selectable worlds with tunable styles, user-saved custom styles, and a discovery path that turns tinkering into conversations with Otis. The wait-and-reveal mechanics (deferred reveal, lifecycle contract, quick Haiku call, ambient readiness cue) stay in `thinking_time.md`; this doc covers what the visuals are and how they are chosen, tuned, saved, and understood.

Status: design ahead of code except where marked built. Build order lives in `roadmap_and_milestones.md`.

## Glossary

The single vocabulary, used verbatim across code labels, this doc, and the world realms.

- World — an engine/scene with one settings vocabulary. A world owns its panels and their hotkeys, and whether it has a realm at all. Watch time is recorded per world, but a world does not own a threshold or an earned topic-button itself — see Evaluation group.
- Evaluation group — a named set of world ids plus one threshold and one topic-button; the unit a watch-time threshold applies to. A world may belong to no group (no earned topic-button yet) or to one.
- Settings — the flat object of a world's engine values, its own type per world (`Clouds_in_the_sky_settings`, `Fractal_clouds_settings`, `Fractal_clouds_WebGL_settings`; each a sky half plus the shared `Meadow_settings`). Pure look/motion knobs; carries no identity and no pace fields.
- Style — a world's Settings, named (and, when saved, with an image): World + Settings, named = Style. Shipped or user-saved.
- Mode — a style we shipped (cartoon, fluffy, turbulent, gooey). Every mode is a style; not every style is a mode.
- Shelf — the selection UI on the waiting screen: every style is one button, image plus caption; shipped styles clustered by world in a fixed top band, the user's saved styles intermixed in a bottom band.
- Panel — one surface of the in-visual tuning UI, owned by a world. The cloud worlds have three: the Meadow panel (top-left corner), the Clouds panel (bottom-right corner), and the actions panel (top edge, centered).
- Friendly mode / Expert mode — the two levels of a settings panel's controls: friendly is a small hand-picked subset, expert is the full set of the panel's group. One expert flag per world, toggled by `E`, switches all of the world's panels at once and persists per user and world.
- Driver — a world's animation simulation; owns Scene Time and the transport events.
- Pace — ramp-up, ramp-down, and growth timing. Module constants, never style fields.

The driver/author vocabulary — Scene Time, the transport events, Author Mode, and the run-time/spawn-time field categories — lives in `visuals_nomenclature.md`, extending this glossary.

## The worlds

- `clouds_in_the_sky` — the modes engine (`src/thinking_visuals/visuals/clouds_in_the_sky.ts`): the Bliss-style scene with the shipped modes. (`clouds_in_the_sky_enhanced.ts` is a lab-only artefact, unused in production.)
- `fractal_clouds` — the SVG photoreal cloud engine (`visuals/fractal_clouds.ts`): whole-sky noise displacement and fractal cloud edges, drawn through the world's own SVG filters. Built and in the catalog.
- `fractal_clouds_WebGL` — the GPU sibling of `fractal_clouds` (`visuals/fractal_clouds_WebGL.ts`): the same clouds and shared population engine, drawn on a baked noise texture, with the SVG world's hardcoded values exposed as real fields. Both fractal worlds ship. The engines and their shared substrate are in `cloud_worlds_consolidation.md`.
- `animated_typography` — built, early; gains the shelf/panel treatment later.
- `away` — built; no panel, no styles, no earned topic — it accumulates watch time while nobody watches, by design.
- `starfield` — finished in another workspace; parked.

The meadow: the hills with growing grass and flowers (lab: `src/dev/lab/enhanced_hills.html`) become one shared component grounding both cloud worlds. The scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into a stable, complete scene that outlasts the clearing sky. Change too slow to watch rewards leaving and returning — the same register as the ambient readiness cue.

## The shelf

The shelf replaces the icon-only row on the waiting screen. Every selectable visual is one button — an image with a caption beneath — so selection happens on the waiting screen and the visual itself needs no selection UI. It has two bands: a top band of the shipped styles, clustered by world in fixed order, and a bottom band of the user's saved styles, all worlds intermixed in creation order, with a thin seam between them that appears only once the user has styles. The split freezes the shipped buttons' positions — saving a style only grows the bottom band, never reflows the top — and mixing worlds costs nothing, since each style's world is carried by its emblem. Custom styles are per-user; a saved style's image is its emblem (a 128px thumbnail painted offline from the settings, recognition over fidelity), while shipped buttons use a prepared image.

Built. The shipped styles are the `clouds_in_the_sky` modes, one Natural each for `fractal_clouds` and `fractal_clouds_WebGL`, and one button each for `animated_typography` and `away`. Every styled world's buttons carry their own per-style emblem image (`{world_id}_{style_id}`); the shared `Mode_placeholder` remains only for the styleless worlds (`animated_typography`, `away`). Build details: `custom_styles_plan.md` and `cloud_worlds_consolidation.md`.

## In-visual tuning

Visuals are UI-less by default. The tuning UI is a set of world-owned panels; for the cloud worlds: the Meadow panel in the top-left corner, the Clouds panel in the bottom-right corner, and the actions panel centered on the top edge (there is more sky than hill to spare). `M` toggles the Meadow panel, `C` toggles the Clouds panel; the actions panel is visible whenever at least one settings panel is open. Panels and hotkeys are world-owned — a world may have other panels, or none at all.

The settings panels show their controls in friendly or expert mode. Friendly mode is a small hand-picked subset per panel: three to five simple value controls (the counts and their like), one or two checkboxes, and one dual range. Expert mode is the full control set of the panel's group, in group order — the friendly controls take their places within the groups, so control positions change between modes; accepted. `E` toggles the world's expert flag for all panels at once; the flag starts off (friendly) and persists per user and per world — `expert_world_ids` on the stored user holds the world ids the user is expert in. Which controls are friendly is tuned by feel per world and recorded once settled; every control declares its panel and whether it is friendly, so moving one is a one-field change.

The actions panel carries the style actions as buttons: New and Update. New mints a custom style from the current settings; Update exists when the world was loaded with a user style. Opening any panel enters Author Mode: the scene completes and the driver halts, and every control applies live — spawn-time edits reconcile the population immediately. The scene state is stored when the first panel opens and restored when the last one closes. The Clouds panel carries the cloud-authoring aids: the Animate-clouds toggle (default frozen; at the Completed Scene the clouds are the only visible motion) and Respawn Clouds (decisions: `cloud_worlds_consolidation.md`, The driver/author split; vocabulary: `visuals_nomenclature.md`).

The pace invariant: pace is module constants and never fields of the style object. Save cannot capture it; no custom style can change how a world breathes.

## Custom styles

Save mints a shelf button: the user names the style, the app paints an emblem offline from the settings (a 128px thumbnail, never a capture of the live scene), and the button appears in the world's cluster. Rename and delete exist for user-owned styles only.

One wrapper shape for shipped and saved styles — the wrapper owns identity and provenance, the settings object stays pure engine values. Shipped styles are the worlds' hard-coded presets; custom styles live in the per-user IndexedDB store, their emblem a Blob embedded in the same record (no separate image namespace). The settings object is exactly the engine's flat per-world type, which keeps adding or removing a knob a single change and makes a style one self-contained JSON object.

```json
{
  "style_id": "b7c1f0e2-9a4d-4f83-8c21-1e5d0a6b7c9e",
  "world_id": "clouds_in_the_sky",
  "name": "Flowery hill",
  "origin": "user",
  "settings": {
    "silhouette": "varied",
    "turbulence": false,
    "goo": false,
    "blend": "normal",
    "target_cloud_count": 9,
    "scale_min": 0.55,
    "scale_max": 1.45,
    "speed_scale": 0.4,
    "blur_pixels": 6,
    "layer_opacity": 0.9,
    "bob_min_pixels": 4,
    "bob_max_pixels": 14,
    "churn_pixels": 3
  }
}
```

`style_id` is a `crypto.randomUUID()`; `origin` is projected by the cache, not stored; the emblem rides the record as a Blob, not in this JSON; and `settings` shows only the sky half — the shared meadow fields (`Meadow_settings`) are omitted here. Note what is absent from `settings`: no pace fields — the pace invariant, visible. (`silhouette` picks the cloud shape generator: `symmetric` is the fixed identical-puff layout, the cartoon look; `varied` generates a unique layout per cloud.) The full data model and control flow are in `custom_styles_plan.md`.

## Watch time: record per visualization, evaluate accumulated

Recording and evaluating are two separate steps. A visualization never knows about either — both live outside `Thinking_visual`/`Active_thinking_visual`, at the overlay that hosts them.

**Record.** Every time a visualization is shown and later disposed, one row is appended to a per-user, append-only log — no running totals, no in-place accumulation:

```json
{ "world_id": "fractal_clouds", "shown_at": 1731000000000, "disposed_at": 1731000234000 }
```

`world_id` is the `Thinking_visual.id` (`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`, `animated_typography`, `away`), and both timestamps are plain `Date.now()` — the simplest timestamp available, nothing derived. The natural seam is `thinking_visual_overlay.ts`: `activate(visual)` already has `visual.id` at the exact moment a scene is shown, and `tear_down_visual()` (called from both `deactivate()` and the next `activate()`) is the exact moment it is disposed. Recording hooks in there; `create()`, `start()`, `finish()`, `dispose()` on the visual itself stay untouched. The log holds every world, including `away` — recorded like the rest even though it has no evaluation group today.

**Evaluate.** An evaluation group is a named set of world ids plus one threshold and one topic-button — a group, not a world, is the unit a threshold applies to. Today there is exactly one group: the three cloud worlds (`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`) summed together against one threshold, deciding one earned topic-button. `animated_typography` and `away` are recorded but belong to no group yet — they may each get their own group later. The maximum number of earned topic-buttons is the number of groups, not the number of worlds.

Evaluation is not lazy or cached: each time `topic_start_page.ts` renders (the page that builds the intent buttons from `available_intents`), it sums the relevant rows of the log per group and checks each group's threshold against its own sum — the log is small enough that resumming it on every render is negligible, and a cached total would be a second bookkeeping path for no benefit. Crossing a group's threshold makes its topic-button appear alongside the intent buttons — a deterministic offer, never in-conversation behavior. Since the log only grows and durations are never negative, a group's sum is monotonic: once it crosses the threshold it stays crossed on every later render, so "earned forever" falls out of resumming the same log — no separate earned flag to persist. Thresholds are constants living with the group definition, picked by feel. The button labels (of the shape "What about those clouds in the sky?") are localized UI strings written in Otis's voice, deliberately ambiguous — either fork of the conversation is a good one. The persona-side artifact behind the button is the intent prose it opens, which stays Otis-facing and separate from the visible label. Otis is transparent about the measurement when asked: the app counts watch time and said so, understanding over magic.

## The world realms

At most one realm per world — realm existence, like panels, is up to the world; a threshold belongs to the world's evaluation group, if it has one. The realm mechanism stays untouched: realms remain tool-only, pulled through `read_realm`. When an earned topic-button is clicked, all world-realms are listed in that turn's bundle (via `compose_tool_bundles`), and the topic's authored intent markdown directs Otis: first find out which is meant (the real thing or the visual), and if the visual, read that world's realm before going further. The pull's round-trip folds into the thinking-time beat like every realm pull. Regular conversations never see the world-realms in the roster, so no meta-topic about the app leaks into them.

A world realm is the world's manual: the hotkeys and panels (`M`, `C`, `E`, the actions panel), the settings glossary in the shelf's own vocabulary, the performance playground (which knobs tank the frame rate and why that is a doorway into what fps means), and the internals at surface depth (SVG, filters, seeds). The Fractal Clouds manual carries the fractal doorway — self-similarity, why `fractalNoise` is named that — not just sliders. Manuals are distilled from the lab docs (`src/dev/lab/clouds_in_the_sky_enhanced_experimentation.md` and its satellites) and are Otis-facing, so they need no translation.

## Build order

Two slices, ahead of M5 (see `roadmap_and_milestones.md`). Slice 1 — worlds, the shelf, custom styles, and the meadow — is built: the pure experience layer, no new Otis machinery. Slice 2 — watch time, earned topic-buttons, and world realms — is next; the build plan is `watch_time_and_world_realms_plan.md`. "Share a sky" (style export/import between users) is parked in `misc/future_ideas.md`.
