# Thinking visuals — open design decisions

A temporary working file. The locked-decision list keeps the context in one place; each open decision below ends with a `Decision:` line to edit directly. Once every decision is locked, this file dissolves into `planning/experience/thinking_visuals.md` plus the satellite edits (`thinking_time.md`, `AGENTS.md`, `roadmap_and_milestones.md`, `future_ideas.md`) and is deleted.

## Locked so far

Terminology: a **world** is an engine/scene with one settings vocabulary. The worlds: `clouds_in_the_sky` (the modes engine), `fractal_clouds` (the counter-drift engine), `animated_typography`, `away`, later `starfield`. A **style** is a named settings object of a world, shipped or user-saved. A **mode** is a style we shipped (cartoon, fluffy, turbulent, gooey). Every mode is a style; not every style is a mode.

The current simple clouds visual (`src/thinking_visuals/visuals/clouds_in_the_sky.ts`) is a placeholder, removed when the `clouds_in_the_sky` world lands. There is no "classic" mode.

The shelf is the picker. Every selectable visual is one button — image plus caption beneath — on the waiting screen. Buttons cluster by world; built-ins keep a fixed order; custom styles append in creation order; custom styles are per-user.

Visuals are UI-less by default. `G` toggles the friendly panel; the expert controls open through a door nested inside the panel, not a second hotkey. Time control is a Play/Pause button only: pause halts all automatic animation for tuning, play resumes where it left off. Driver-owned sliders are disabled while playing, with a hint ("pause to change"), so the relationship to the driver is visible without glitch or silent failure (option c); look-driven sliders stay live.

Panel architecture: every control declares its level (friendly or expert), so moving a control between levels is a one-field change. Which controls sit at which level is lab taste, tuned by feel per world and recorded once settled. The level structure itself is world-owned: not every world has the two-level panel — a world may have one level, or no panel at all.

The pace invariant: ramp-up, ramp-down, and growth timing are module constants and never fields of the style object. Save cannot capture them; no custom style can change how a world breathes.

Save mints a shelf button: the user names the style, the app captures an image from the live scene at save time (downscale + crop), and the button appears in the world's cluster.

One meadow, shared: the hills with grass and flowers (`src/dev/lab/enhanced_hills.html`) become one component that grounds both `clouds_in_the_sky` and `fractal_clouds`. The scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into a stable, complete scene that outlasts the clearing sky.

Watch time replaces the selection counter: a per-user `world_watch_time` record accumulates seconds per world — timestamp when the scene is shown, timestamp when it is disposed, the difference added on dispose. Crossing a threshold makes a topic button appear at the next topic start — a deterministic offer, never in-conversation behavior. Otis is transparent about the measurement when asked. Thresholds are per-world values, picked by feel and recorded per world; a world may have no earned topic at all (`away` is the likely case — it is designed to accumulate time while nobody watches).

Realms: at most one realm per world — realm existence, like thresholds and panel levels, is up to the world. The realm mechanism stays untouched: realms remain tool-only, pulled through `read_realm`. When a "What about <World>?" topic button is clicked, all world-realms are listed in that turn's bundle (via `compose_tool_bundles`), and the topic's authored intent markdown directs Otis: first find out which is meant (the real thing or the visual), and if the visual, read that world's realm before going further. The pull's round-trip folds into the thinking-time beat like every realm pull. Regular conversations never see the world-realms in the roster. The Fractal Clouds manual carries the fractal doorway (self-similarity, why `fractalNoise` is named that), not just sliders.

Custom style storage: one wrapper shape for shipped and saved styles — the wrapper owns identity and provenance, the settings object stays pure engine values. The only difference is origin: modes are hard-coded, custom styles live in the per-user IndexedDB store, captured images as blobs in the same namespace.

Milestones: the visuals milestone lands **before** M5 (music is postponed — it comes from a different direction and builds on infrastructure from before). Two slices: first worlds/shelf/panel/Save/meadow (pure experience layer), then earned topics + realms. The Fractal Clouds lab experiments are complete; the remaining work is integration.

"Fractal Clouds" is the enhanced cloud world's name. "Share a sky" (style JSON export/import between users) goes to `future_ideas.md`.

## D2 — Shape of the earned invitation

Context: `world_watch_time` accumulates per world, thresholds are per-world, and a world may have no earned topic (all locked). The one remaining question: what does crossing a threshold produce at topic start, given several worlds can cross theirs over time?

Options: (a) each world earns its own button, buttons persist — could accumulate several extra buttons over time; (b) one invitation slot, serial: it shows the world with the highest watch time past its threshold that has not yet had its conversation; after that conversation happens, the slot may later offer the next world.

Recommendation: (b) — invitations arrive one at a time, topic start stays calm, and every world still gets its moment eventually.

Decision:

## Example JSON shapes (illustrative values)

The settings object — exactly today's `Cloud_mode` minus identity (see the storage decision). `silhouette` picks the cloud shape generator: `symmetric` is the fixed identical-puff layout (the cartoon look), `varied` generates a unique layout per cloud. Note what is absent: no ramp or growth fields anywhere — the pace invariant, visible:

```json
{
  "silhouette": "symmetric",
  "turbulence": false,
  "goo": false,
  "blend": "normal",
  "target_cloud_count": 9,
  "scale_min": 0.55,
  "scale_max": 1.45,
  "birth_scale_percent": 50,
  "speed_scale": 0.4,
  "blur_pixels": 0,
  "layer_opacity": 0.9,
  "bob_min_pixels": 4,
  "bob_max_pixels": 14,
  "churn_pixels": 3,
  "fade_in_seconds": 6,
  "fade_out_seconds": 6,
  "lifespan_min_seconds": 30,
  "lifespan_max_seconds": 120
}
```

A saved custom style — the wrapper owns identity and provenance; `settings` is the object above; `image_key` points at the blob in the per-user store:

```json
{
  "style_id": "style_7f3a",
  "world_id": "clouds_in_the_sky",
  "name": "Flowery hill",
  "origin": "user",
  "image_key": "style_image_7f3a",
  "settings": { "…": "the settings object above" }
}
```

The watch-time record — one per user, seconds per world:

```json
{
  "clouds_in_the_sky": 234,
  "fractal_clouds": 5486553,
  "animated_typography": 2451,
  "away": 58
}
```
