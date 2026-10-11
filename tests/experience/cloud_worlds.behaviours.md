# documentation/experience/cloud_worlds.md

The behaviours below are the ones `documentation/experience/cloud_worlds.md` states, in its words.

## Shorthands

- The three cloud worlds are `clouds_in_the_sky`, `fractal_clouds` and `fractal_clouds_WebGL`.
- The WebGL world is `fractal_clouds_WebGL`.
- The meadow is the hills with growing grass and flowers that ground every cloud world.
- Pace is the ramp-up, ramp-down and growth timing.
- A custom style is one record in the IndexedDB store `custom_styles`.
- Shipped styles are the worlds' presets in code.
- The cache is the in-memory cache that sits over the store.
- The expert flag is the world's flag that `E` toggles, between friendly and expert.

## The worlds

- Each cloud world is a full-viewport scene grounded by the shared meadow.
- `clouds_in_the_sky` is the Bliss-style sky with its shipped modes.
- `fractal_clouds` draws photoreal cloud edges displaced by one whole-sky noise field.
- `fractal_clouds_WebGL` draws the same clouds as `fractal_clouds`.
- `fractal_clouds_WebGL` exposes as settings the values `fractal_clouds` hardcodes.
- `fractal_clouds` and `fractal_clouds_WebGL` differ only in rendering: both spawn, drift and reconcile their clouds by the same simulation with the shared cloud geometry.
- A world's settings are one flat object, its sky half plus the meadow half, `Meadow_settings`.
- A world's settings hold look and motion only, no identity and no pace.
- Pace is constant, so a style cannot capture it and no custom style can change the ramp-up, ramp-down or growth timing of a world.

## The meadow

- The scene starts at a bare hill.
- Grass grows first.
- Grass grows almost imperceptibly.
- Flowers start later than grass.
- Flowers grow slower than grass.
- Grass and flowers both cap into a stable completed scene.
- The stable completed scene outlasts the clearing sky.
- Painting runs in a Web Worker that owns the flora canvas, so meadow growth never blocks a world's animation.
- Without worker or offscreen-canvas support, the hills render and no flora is painted.

## The frame loop

- One `requestAnimationFrame` loop steps every world.
- The loop is throttled to a capped frame rate.
- The loop calls the world's step once per rendered frame, with the step in seconds.
- The loop exposes the frame's script time for the performance hint.
- The first rendered frame is a zero step, so the gap between construction and first paint never jumps the simulation.
- Under time-based motion timing, screen speed is independent of frame rate.
- Under frame-based motion timing, a slow machine runs the world slower rather than stuttering.

## The panels

- `M` toggles the Meadow panel.
- `C` toggles the Clouds panel.
- The actions panel shows while a settings panel is open.
- While a panel is open, the scene completes and freezes.
- While a panel is open, every control applies live to the frozen scene.
- While a panel is open, the meadow is full-grown.
- When the last panel closes, the meadow returns to its growth.
- Controls are number, checkbox, select and dual-range.
- Each control is tagged with its panel and whether it is friendly.
- `E` toggles the world's expert flag.
- Friendly shows a hand-picked subset of the controls.
- Expert shows the full set of the controls.
- The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.
- The Clouds panel carries Animate, which lets the clouds move.
- The Clouds panel carries Respawn, which replaces the sky's clouds from the current settings.
- A change of the cloud count reconciles the population at once.
- The actions panel carries New and Update.

## Custom styles

- A custom style record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.
- `settings` is the world's flat settings object, stored opaque.
- Shipped styles are not stored.
- The cache marks every saved style as custom.
- `load_custom_styles` reads every record at boot.
- `load_custom_styles` replaces the held set.
- After `load_custom_styles`, every reader is synchronous.
- The shelf re-renders when the set changes.
- The emblem is painted offline from the settings and a seed, never from the live scene.
- The emblem is 128 pixels square.
- The emblem is stored as a WebP Blob.
- Save and edit run through one modal dialog.
- The dialog is mounted in the world's shadow root, so that it has the world's look.
- The dialog previews the emblem.
- The dialog offers Reroll with a new seed.
- The dialog takes the name.
- Save requires the name.
- The dialog takes the shelf hotkey as a key press.
- In edit mode, the dialog adds a two-step delete.
- A hotkey is judged against every hotkey the style cannot take.
- Every hotkey the style cannot take is mapped to the caption of the button that carries it.
- When the hotkey is a taken key, Save is disabled and the reason is shown under the hotkey row.
- When the hotkey is a character that is not a letter or a digit, Save is disabled and the reason is shown under the hotkey row.
- The dialog owns the keyboard while open, so the panel hotkeys do not fire behind it.
- Escape cancels the dialog.
- A backdrop click cancels the dialog.
- The dialog reports its outcome.
- Persistence is the caller's.
- A world runs under a style context, shipped or a custom style's id.
- New saves the current settings as a new style.
- The world adopts the style that New saves, so a session started from a shipped style becomes that custom style.
- Update is shown while a custom style is loaded.
- Update saves the name, the hotkey, the current settings and a fresh emblem.
- Update deletes the style.
- Deleting the style releases the binding back to shipped and frees the hotkey.

## The shadow boundary

- Each cloud world encapsulates its scene in an open shadow root.
- Document CSS cannot match inside a cloud world's shadow root.
- Themes are app-only and reach no world.

## The performance hint and the WebGL notice

- Every cloud world carries an in-scene performance hint.
- The performance hint is a badge with the glyph U+1F975 in the top-right corner.
- The badge is driven by frame-rate sampling with hysteresis.
- A click on the badge opens its explanation.
- While a settings panel is open, the performance hint carries a frame-rate readout.
- The WebGL world reports its one dependency instead of probing for it: the renderer fires the context state it already knows, ready, unavailable or lost.
- When the renderer fires the context state unavailable or lost, the WebGL world answers with a quiet notice card at the top of the sky, writes one diagnostics log entry, and keeps the sky and the meadow running under the notice.
- A machine without WebGL sees the scene minus the clouds and a sentence saying why.
- The shelf button stays unconditional.
