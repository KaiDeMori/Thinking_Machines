# Thinking visuals — worlds, the shelf, and the earned intents

The design for the thinking visuals as a full feature: selectable worlds with tunable styles, user-saved custom styles, and a discovery path that turns tinkering into conversations with Otis. The wait-and-reveal mechanics (deferred reveal, lifecycle contract, quick Haiku call, ambient readiness cue) stay in `thinking_time.md`; this doc covers what the visuals are and how they are chosen, tuned, saved, and understood.

Status: design ahead of code except where marked built.

## Glossary

The single vocabulary, used verbatim across code labels, this doc, and the clouds realm.

- World — an engine/scene with one settings vocabulary. A world owns its panels and their panel hotkeys. Watch time is recorded per world, but a world does not own a threshold or an earned intent button — those belong to the one earned intent (see Watch time).
- Settings — the flat object of a world's engine values, its own type per world (`Clouds_in_the_sky_settings`, `Fractal_clouds_settings`, `Fractal_clouds_WebGL_settings`; each a sky half plus the shared `Meadow_settings`). Pure look/motion knobs; carries no identity and no pace fields.
- Style — a world's Settings, named (and, when saved, with an image): World + Settings, named = Style. Shipped or user-saved.
- Mode — a style we shipped (cartoon, fluffy, turbulent, gooey). Every mode is a style; not every style is a mode.
- Shelf — the selection UI on the waiting screen: every style is one button, image plus caption; shipped styles clustered by world in a fixed top band, the user's saved styles intermixed in a bottom band.
- Shelf hotkey — the one key that presses a shelf button on the waiting screen: fixed for a shipped button, chosen in the custom-style dialog for a saved style, and optional there. Distinct from a world's panel hotkeys (`M`, `C`, `E`), which act only inside a running visual.
- Panel — one surface of the in-visual tuning UI, owned by a world. The cloud worlds have three: the Meadow panel (top-left corner), the Clouds panel (bottom-right corner), and the actions panel (top edge, centered).
- Friendly mode / Expert mode — the two levels of a settings panel's controls: friendly is a small hand-picked subset, expert is the full set of the panel's group. One expert flag per world, toggled by `E`, switches all of the world's panels at once and persists per world.
- Driver — a world's animation simulation; owns Scene Time and the transport events.
- Pace — ramp-up, ramp-down, and growth timing. Module constants, never style fields.

The driver/author vocabulary — Scene Time, the transport events, Author Mode, and the run-time/spawn-time field categories — lives in `visuals_nomenclature.md`, extending this glossary.

## The worlds

- `blank_screen` — the base visual (`visuals/blank_screen.ts`): a veil in the person's colour, fading in on start and out on finish, with one control — the colour, persisted as the preference `otis_dio_blank_screen_color`. No panel, no styles.
- `clouds_in_the_sky` — the modes engine (`src/thinking_visuals/visuals/clouds_in_the_sky.ts`): the Bliss-style scene with the shipped modes. (`clouds_in_the_sky_enhanced.ts` is a lab-only artefact, unused in production.)
- `fractal_clouds` — the SVG photoreal cloud engine (`visuals/fractal_clouds.ts`): whole-sky noise displacement and fractal cloud edges, drawn through the world's own SVG filters. Built and in the catalog.
- `fractal_clouds_WebGL` — the GPU sibling of `fractal_clouds` (`visuals/fractal_clouds_WebGL.ts`): the same clouds and shared population engine, drawn on a baked noise texture, with the SVG world's hardcoded values exposed as real fields. Both fractal worlds ship. The engines and their shared substrate are in `cloud_worlds_consolidation.md`.
- `animated_typography` — built; parked out of the shelf (`parked_thinking_visuals` in the catalog).
- `away` — built; parked out of the shelf; no panel, no styles.
- `soundscape` — built; parked out of the shelf (`soundscapes/Soundscapes.md`).
- `starfield` — finished in another workspace; parked.

The meadow: the hills with growing grass and flowers (lab: `src/dev/lab/enhanced_hills.html`) become one shared component grounding both cloud worlds. The scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into a stable, complete scene that outlasts the clearing sky. Change too slow to watch rewards leaving and returning — the same register as the ambient readiness cue.

## The shelf

The shelf replaces the icon-only row on the waiting screen. Every selectable visual is one button — an image with a caption beneath — so selection happens on the waiting screen and the visual itself needs no selection UI. It has two bands: a top band of the shipped styles, clustered by world in fixed order, and a bottom band of the user's saved styles, all worlds intermixed in creation order, with a thin seam between them that appears only once the user has styles. The split freezes the shipped buttons' positions — saving a style only grows the bottom band, never reflows the top — and mixing worlds costs nothing, since each style's world is carried by its emblem. Custom styles are per-user; a saved style's image is its emblem (a 128px thumbnail painted offline from the settings, recognition over fidelity), while shipped buttons use a prepared image.

Built. The shipped buttons are the blank screen's one button (its image an inline swatch of the current colour), the `clouds_in_the_sky` modes, `fractal_clouds`' one Natural style, and `fractal_clouds_WebGL`'s one Natural (WebGL) style. Every styled world's buttons carry their own per-style emblem image (`{world_id}_{style_id}`); the shared `Mode_placeholder` remains for any styleless world without an image of its own. Every button also shows its world's `hint_icon` in the corner, with the world's `display_name` as a hover tooltip. The icon pins its color and font-family rather than the usual theme tokens, and its glyph carries the emoji variation selector (`U+FE0F`) — otherwise a bundled reading font can render its own glyph for the symbol instead of the system's color-emoji one. Build details: `custom_styles_plan.md` and `cloud_worlds_consolidation.md`.

Every shipped button carries a fixed shelf hotkey, held in one table (`shipped_hotkeys`, `src/thinking_visuals/thinking_visual_hotkeys.ts`): `b` Blank screen, `c` Cartoon, `f` Fluffy, `t` Turbulent, `g` Gooey, `n` Natural, `w` Natural (WebGL). A saved style carries the hotkey the person gave it, or none. A shelf hotkey is one letter or one decimal digit, stored in lower case, and unique among the buttons of one user's shelf. The button carries it as `data-thinking-visual-hotkey`, and the caption shows it by two rules (`caption_with_hotkey`): when the caption contains the key, its first matching character, compared without regard to case, is bold (`.thinking-visual-shelf__hotkey`); otherwise " (X)" follows the caption in normal weight (`.thinking-visual-shelf__hotkey-suffix`), the key in upper case, or in its own case when its upper case is longer than one character. Every caption part enters as text, never as markup. How a key press reaches the button is in `thinking_time.md`, The thinking visuals.

## In-visual tuning

Visuals are UI-less by default. The tuning UI is a set of world-owned panels; for the cloud worlds: the Meadow panel in the top-left corner, the Clouds panel in the bottom-right corner, and the actions panel centered on the top edge (there is more sky than hill to spare). `M` toggles the Meadow panel, `C` toggles the Clouds panel; the actions panel is visible whenever at least one settings panel is open. Panels and panel hotkeys are world-owned — a world may have other panels, or none at all.

The settings panels show their controls in friendly or expert mode. Friendly mode is a small hand-picked subset per panel: three to five simple value controls (the counts and their like), one or two checkboxes, and one dual range. Expert mode is the full control set of the panel's group, in group order — the friendly controls take their places within the groups, so control positions change between modes; accepted. `E` toggles the world's expert flag for all panels at once; the flag starts off (friendly) and persists per world — the preference `otis_dio_expert_world_ids` holds the ids of the worlds in expert mode. Which controls are friendly is tuned by feel per world and recorded once settled; every control declares its panel and whether it is friendly, so moving one is a one-field change.

The actions panel carries the style actions as buttons: New and Update. New mints a custom style from the current settings; Update exists when the world was loaded with a user style. Opening any panel enters Author Mode: the scene completes and the driver halts, and every control applies live — spawn-time edits reconcile the population immediately. The scene state is stored when the first panel opens and restored when the last one closes. The Clouds panel carries the cloud-authoring aids: the Animate-clouds toggle (default frozen; at the Completed Scene the clouds are the only visible motion) and Respawn Clouds (decisions: `cloud_worlds_consolidation.md`, The driver/author split; vocabulary: `visuals_nomenclature.md`).

The pace invariant: pace is module constants and never fields of the style object. Save cannot capture it; no custom style can change how a world breathes.

## Custom styles

Save mints a shelf button: the user names the style, may give it a shelf hotkey, the app paints an emblem offline from the settings (a 128px thumbnail, never a capture of the live scene), and the button appears in the shelf's bottom band. Rename, a change of hotkey, and delete exist for custom styles only.

One wrapper shape for shipped and saved styles — the wrapper owns identity and provenance, the settings object stays pure engine values. Shipped styles are the worlds' hard-coded presets; custom styles live in the per-user IndexedDB store, their emblem a Blob embedded in the same record (no separate image namespace). The settings object is exactly the engine's flat per-world type, which keeps adding or removing a knob a single change and makes a style one self-contained JSON object.

```json
{
  "style_id": "b7c1f0e2-9a4d-4f83-8c21-1e5d0a6b7c9e",
  "world_id": "clouds_in_the_sky",
  "name": "Flowery hill",
  "origin": "custom",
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

## Watch time: recorded per world, summed for the one earned intent

Recording and evaluating are two separate steps. A visualization never knows about either — both live outside `Thinking_visual`/`Active_thinking_visual`, at the overlay that hosts them.

**Record.** Each world carries one running total of watched milliseconds, in the JSON entry `otis_dio_watch_time_by_world` (`src/storage/watch_time_by_world_store.ts`) — no append-only log, no in-place rows. Every time a visualization is shown and later disposed, `disposed_at − shown_at` is added to that world's total; that add is the only write. The natural seam is `thinking_visual_overlay.ts`: `activate(visual)` has the world id at the moment a scene is shown, and `tear_down_visual()` (called from both `deactivate()` and the next `activate()`) is the moment it is disposed. The overlay fires one `on_visual_watched({ world_id, shown_at, disposed_at })` there — the honest `world_id`, not the composite button id — which `conversation_page.ts` wires into the add; the dev gallery leaves it unset, so tinkering is never counted. Every world is recorded, including `away`. An interval cut short by a reload or tab close is simply dropped — the add fires only on dispose.

Built.

**Evaluate.** The clouds button is one of the two earned intent buttons; the other belongs to the conversation history (`interaction_loop.md`). Its `should_appear` sums the three cloud worlds' totals (`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`) and compares against one threshold — both plain consts in `dynamic_intents.ts`, no group abstraction. The check is asynchronous like every earned intent's, because the history check reads IndexedDB, and the conversation start page awaits them all before rendering. `blank_screen` and the parked worlds are recorded but feed no button. Crossing the threshold makes the clouds button appear on the conversation start page — a deterministic offer, never in-conversation behavior. Because totals only grow and durations are never negative, the sum is monotonic: once it crosses the threshold it stays crossed, so "earned forever" falls out of the sum with no separate flag to persist. The button label is a localized UI string, separate from the intent it opens. Otis is transparent about the measurement when asked: the app counts watch time and said so, understanding over magic.

## The clouds realm

Built. There is exactly one realm behind the earned intent — the `clouds_in_the_sky` realm — and there will only ever be one: it is Otis's guide to the clouds visual, spanning all three cloud worlds. It is not one-per-world; a world does not own a realm. The realm mechanism stays untouched: realms remain tool-only, pulled through `read_realm`. This one realm is kept out of the base registry and added to the roster only on the earned intent's turn (via `compose_tool_bundles`); the intent's own markdown carries the authored prose directing Otis on that turn. The pull's round-trip folds into the thinking-time beat like every realm pull. Regular conversations never see it in the roster, so no meta-topic about the app leaks into them.

