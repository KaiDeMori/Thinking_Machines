# documentation/experience/cloud_worlds.md

The behaviours below are the ones `documentation/experience/cloud_worlds.md` states, in its words.

## Shorthands

- Pace, the ramp-up, ramp-down and growth timing, is module constants.
- A custom style is one record in the IndexedDB store `custom_styles`.
- Every cloud world carries an in-scene performance hint, a 🥵 badge in the top-right corner driven by frame-rate sampling with hysteresis, which opens its explanation on click.
- `E` toggles the world's expert flag, friendly showing a hand-picked subset and expert the full set.
- Shipped styles are the worlds' presets in code.
- Over the store sits an in-memory cache.
- A world runs under a style context, shipped or a custom style's id.
- A bare probe page stays for isolated frame-rate measurement.

## The worlds

- Each cloud world is a full-viewport scene grounded by the shared meadow.
- `clouds_in_the_sky` is the Bliss-style sky with its shipped modes.
- `fractal_clouds` draws photoreal cloud edges displaced by one whole-sky noise field, through the world's own SVG filters.
- `fractal_clouds_WebGL` draws the same clouds on the GPU against a baked noise texture.
- `fractal_clouds_WebGL` exposes as settings the values the SVG world hardcodes.
- The two fractal worlds share one population engine, the spawn, drift and reconcile simulation with the shared cloud geometry, and differ only in rendering.
- A world's settings are one flat object, its sky half plus the meadow half, `Meadow_settings`.
- A world's settings hold look and motion only, no identity and no pace.
- A style cannot capture pace.
- No custom style can change how a world breathes.

## The meadow

- The hills with growing grass and flowers are one component that grounds every cloud world.
- The scene starts at a bare hill.
- Grass grows first, and flowers start later.
- Grass grows almost imperceptibly.
- Flowers grow slower than the grass.
- Grass and flowers both cap into a stable completed scene.
- The stable completed scene outlasts the clearing sky.
- Painting runs in a Web Worker that owns the flora canvas, so meadow growth never blocks a world's animation.
- Without worker or offscreen-canvas support, the hills render and no flora is painted.

## The frame loop

- One loop steps every world: a `requestAnimationFrame` loop throttled to a capped frame rate.
- The loop calls the world's step once per rendered frame with the step in seconds.
- The loop exposes the frame's script time for the performance hint.
- The first rendered frame is a zero step, so the gap between construction and first paint never jumps the simulation.
- With time-based motion timing, the screen speed is independent of frame rate.
- With frame-based motion timing, a slow machine runs the world slower rather than stuttering.

## The panels

- In each world, `M` toggles the Meadow panel.
- In each world, `C` toggles the Clouds panel.
- The actions panel shows while a settings panel is open.
- While a panel is open, the scene completes and freezes.
- While a panel is open, every control applies live to the frozen scene.
- While a panel is open, the meadow stands full-grown.
- When the last panel closes, the meadow returns to its growth.
- A control is a number, a checkbox, a select or a dual-range.
- Each control is tagged with its panel and whether it is friendly.
- `E` toggles the world's expert flag.
- Friendly shows a hand-picked subset of the controls.
- Expert shows the full set.
- The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.
- The Clouds panel carries Animate, which lets the clouds move.
- The Clouds panel carries Respawn, which replaces the sky's clouds from the current settings.
- A change of the cloud count reconciles the population at once.
- The actions panel carries New and Update.

## Custom styles

- A custom style is one record in the IndexedDB store `custom_styles`.
- The record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.
- `settings` is the world's flat settings object, stored opaque.
- Shipped styles are not stored.
- The cache marks every saved style as custom.
- `load_custom_styles` reads every record at boot and replaces the held set.
- After `load_custom_styles`, every reader is synchronous.
- The shelf re-renders when the set changes.
- A style saved in the dev gallery goes to the same store.
- The emblem is painted offline from the settings and a seed, never from the live scene.
- The emblem is 128 pixels square.
- The emblem is stored as a WebP Blob.
- Save and edit run through one modal dialog.
- The dialog is mounted in the world's shadow root so it wears the world's look.
- The dialog previews the emblem.
- The dialog offers Reroll with a new seed.
- The dialog takes the name.
- Save requires the name.
- The dialog takes the shelf hotkey as a key press.
- In edit mode, the dialog adds a two-step delete.
- A hotkey is judged against every hotkey the style cannot take, each mapped to the caption of the button that carries it.
- A taken key disables Save and shows the reason under the row.
- A character that is not a letter or a digit disables Save and shows the reason under the row.
- The dialog owns the keyboard while open, so the panel hotkeys do not fire behind it.
- Escape cancels the dialog.
- A backdrop click cancels the dialog.
- The dialog reports its outcome, and persistence is the caller's.
- A world runs under a style context, shipped or a custom style's id.
- New saves the current settings as a new style.
- The world adopts the new style, so a session started from a shipped style becomes that custom style.
- Update is shown while a custom style is loaded.
- Update saves the name, the hotkey, the current settings and a fresh emblem.
- Update deletes the style, which releases the binding back to shipped and frees the hotkey.

## The shadow boundary

- Each cloud world encapsulates its scene in an open shadow root, so document CSS cannot match inside.
- The world renders the same in the app, the gallery and the probe.
- The world's stylesheets are injected into the shadow root as inline imports.
- The world's stylesheets reference no theme tokens.
- The world's stylesheets pin the inherited properties on the host.
- Themes are app-only and reach no world.

## The performance hint and the WebGL notice

- Every cloud world carries an in-scene performance hint, a 🥵 badge in the top-right corner.
- The performance hint is driven by frame-rate sampling with hysteresis.
- The performance hint opens its explanation on click.
- Every cloud world carries a frame-rate readout while a settings panel is open.
- The WebGL world reports its one dependency instead of probing for it: the renderer fires the context state it already knows, ready, unavailable or lost.
- When the renderer fires the context state, the world answers with a quiet notice card at the top of the sky, writes one diagnostics log entry, and keeps the sky and the meadow running under the notice.
- A machine without WebGL sees the scene minus the clouds and a sentence saying why.
- The shelf button stays unconditional.

## The dev gallery and the probe

- In the gallery, worlds are categories.
- In the gallery, a world's shipped styles start scenes.
- In the gallery, tuning persists per style across resets and reloads.
- In the gallery, Copy JSON exports the full settings registry.
- A bare probe page stays for isolated frame-rate measurement.
- The gallery and the probe are dev-only.
- The gallery and the probe carry their own styling.
