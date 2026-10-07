# Cloud worlds

The shared architecture under the three cloud worlds: what they share, how they are grounded and stepped, how their settings are tuned, and how a style is stored. What the person meets, the worlds, the visual shelf, the panels and the custom styles, is `documentation/experience/thinking_visuals.md`.

## The worlds

Source folder: `src/thinking_visuals/visuals/`.

Each cloud world is a full-viewport scene grounded by the shared meadow, with an engine of its own and its own settings type. `clouds_in_the_sky` is the Bliss-style sky with its shipped modes. `fractal_clouds` draws photoreal cloud edges displaced by one whole-sky noise field, through the world's own SVG filters. `fractal_clouds_WebGL` draws the same clouds on the GPU against a baked noise texture, with the values the SVG world hardcodes exposed as settings. The two fractal worlds share one population engine, the spawn, drift and reconcile simulation with the shared cloud geometry, and differ only in rendering.

A world's settings are one flat object, its sky half plus the meadow half, `Meadow_settings`: look and motion only, no identity and no pace. Pace, the ramp-up, ramp-down and growth timing, is module constants, so a style cannot capture it and no custom style can change how a world breathes.

## The meadow

Source folder: `src/thinking_visuals/visuals/`.

The hills with growing grass and flowers are one component that grounds every cloud world. The scene starts at a bare hill; grass grows first and almost imperceptibly, flowers start later and grow slower, and both cap into a stable completed scene that outlasts the clearing sky. Painting runs in a Web Worker that owns the flora canvas, so meadow growth never blocks a world's animation; without worker or offscreen-canvas support the hills render and no flora is painted. The flora primitives are shared with the emblem painters.

## The frame loop

Source folder: `src/thinking_visuals/visuals/`.

One loop steps every world: a `requestAnimationFrame` loop throttled to a capped frame rate, which calls the world's step once per rendered frame with the step in seconds and exposes the frame's script time for the performance hint. The first rendered frame is a zero step, so the gap between construction and first paint never jumps the simulation. Motion timing is either time-based, screen speed independent of frame rate, or frame-based, where a slow machine runs the world slower rather than stuttering.

## The panels

Source folder: `src/thinking_visuals/panels/`.

Each world owns its panels: `M` toggles the Meadow panel, `C` the Clouds panel, and the actions panel shows while a settings panel is open. While a panel is open, the scene completes and freezes, and every control applies live to the frozen scene; the meadow stands full-grown and returns to its growth when the last panel closes. Controls are declared as data, number, checkbox, select and dual-range, each tagged with its panel and whether it is friendly. `E` toggles the world's expert flag, friendly showing a hand-picked subset and expert the full set, stored per world in the preference `otis_dio_expert_world_ids`. The Clouds panel carries Animate, which lets the clouds move, and Respawn, which replaces the sky's clouds from the current settings; a change of the cloud count reconciles the population at once. The actions panel carries New and Update.

## Custom styles

Source folders: `src/thinking_visuals/`, `src/storage/`.

A custom style is one record in the IndexedDB store `custom_styles`: `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`, the world's flat settings object, stored opaque. Shipped styles are the worlds' presets in code and are not stored; the cache marks every saved style as custom. Over the store sits an in-memory cache: `load_custom_styles` reads every record at boot and replaces the held set, every reader afterwards is synchronous, and the shelf re-renders when the set changes. A style saved in the dev gallery goes to the same store.

The emblem is painted offline from the settings and a seed, 128 pixels square, never from the live scene: one painter per world, with the WebGL world reusing the fractal painter since its settings are a superset. It is stored as a WebP Blob. Recognition over fidelity.

Save and edit run through one modal dialog, mounted in the world's shadow root so it wears the world's look. It previews the emblem, offers Reroll with a new seed, takes the name, which Save requires, takes the shelf hotkey as a key press, and in edit mode adds a two-step delete. A hotkey is judged against every hotkey the style cannot take, each mapped to the caption of the button that carries it; a taken key, or a character that is not a letter or a digit, disables Save and shows the reason under the row. The dialog owns the keyboard while open, so the panel hotkeys do not fire behind it; Escape and a backdrop click cancel. The dialog reports its outcome, and persistence is the caller's.

A world runs under a style context, shipped or a custom style's id. New saves the current settings as a new style, and the world adopts it, so a session started from a shipped style becomes that custom style. Update, shown while a custom style is loaded, saves the name, the hotkey, the current settings and a fresh emblem, or deletes the style, which releases the binding back to shipped and frees the hotkey.

## The shadow boundary

Source folder: `src/thinking_visuals/visuals/`.

Each cloud world encapsulates its scene in an open shadow root, so document CSS cannot match inside and the world renders the same in the app, the gallery and the probe. The world's stylesheets are injected into the shadow root as inline imports; they reference no theme tokens and pin the inherited properties on the host. Themes are app-only and reach no world.

## The performance hint and the WebGL notice

Source folder: `src/thinking_visuals/`.

Every cloud world carries an in-scene performance hint, a 🥵 badge in the top-right corner driven by frame-rate sampling with hysteresis, which opens its explanation on click, and a frame-rate readout while a settings panel is open. The WebGL world reports its one dependency instead of probing for it: the renderer fires the context state it already knows, ready, unavailable or lost, and the world answers with a quiet notice card at the top of the sky, writes one diagnostics log entry, and keeps the sky and the meadow running under the notice, so a machine without WebGL sees the scene minus the clouds and a sentence saying why. The shelf button stays unconditional.

## The dev gallery and the probe

Source folder: `src/dev/`.

The gallery models worlds, settings and scene: worlds are categories, their shipped styles start scenes, tuning persists per style across resets and reloads, and Copy JSON exports the full settings registry. A bare probe page stays for isolated frame-rate measurement. Both are dev-only and carry their own styling.
