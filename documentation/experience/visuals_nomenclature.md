# Visuals nomenclature

The vocabulary of the thinking visuals, in reading order.

Core principle: a Style describes exactly one state — the Completed Scene.

## World

A scene with its own engine and its own Settings type. A world owns its panels and their panel hotkeys. Watch time is recorded per world; the threshold and the earned intent button belong to the clouds intent, which sums the cloud worlds.

## Settings

The flat object of a world's engine values, its own type per world (`Clouds_in_the_sky_settings`, `Fractal_clouds_settings`, `Fractal_clouds_WebGL_settings`; each a sky half plus the shared `Meadow_settings`). Pure look and motion knobs; carries no identity and no pace fields.

## Style

A world's Settings under a name. A shipped style is one of a world's own presets. A custom style is one the person saved, with its emblem.

## Shelf

The selection on the waiting screen: one button per style, and one per world without styles, each an image plus a caption. The shipped styles are clustered by world in a fixed top band, the custom styles intermixed in a bottom band.

## Shelf hotkey

The one key that presses a shelf button on the waiting screen: fixed for a shipped style, chosen in the custom style dialog for a custom style, and optional there. Distinct from a world's panel hotkeys (`M`, `C`, `E`), which act only inside a running visual.

## Panel

One surface of the in-visual tuning UI, owned by a world. The cloud worlds have the Meadow panel (top-left corner), the Clouds panel (bottom-right corner), and the actions panel (top edge, centered). The Meadow panel and the Clouds panel are the settings panels.

## Friendly controls and expert controls

The two sets of a settings panel's controls: the friendly controls are a small hand-picked subset, the expert controls are the rest of the panel's group. `E` toggles the world's expert flag, which shows or hides the expert controls of all the world's panels at once and persists per world.

## Pace

Ramp-up, ramp-down, and growth timing. Module constants, never Settings fields.

## Driver

A world's animation simulation. It owns Scene Time and the transport events, and the app and the gallery operate it, never the person.

## Author Mode

Active while any panel UI is visible. Entry completes the scene and halts the Driver; edits Settings, applied live against the Completed Scene. The Clouds panel carries a toggle that lets the clouds animate (default frozen). The scene state is stored when the first UI opens and restored when the last UI closes.

## Run-time field

A Settings field the engine reads continuously; edits show immediately by nature.

## Spawn-time field

A Settings field baked into an entity at spawn. In Author Mode, an edit reconciles the population immediately — for cloud count, an increase spawns the new clouds across the sky, a decrease removes the excess. RNG re-rolls making the scene jump are expected.

## Scene Time

The Driver's clock; starts at zero on Reset Scene.

## Reset Scene

Everything to the initial state, Scene Time to zero. The seed is kept.

## Completed Scene

The regime the scene converges to: growth done, cloud population steady, only the clouds still change. A regime, not a frame.

## Complete Scene

Jump into the Completed Scene: Complete Growth plus Complete Clouds.

## Complete Growth

The growth scalars snap to the Style's targets.

## Complete Clouds

The cloud population becomes the steady state the Settings describe: target count, spread across the sky, ages varied.

## Finish Scene

Ends the scene: ramp_down, then dispose. Complete means the mature regime, Finish means the end — never synonyms.

## Freeze Scene

Halts Scene Time via a zero step; nothing resets, resume is seamless. Wall-clock-driven effects (churn) keep moving. Standard equipment for cloud authoring.

## Respawn Clouds

Re-roll the population from the current Settings (a manual Complete Clouds); the authoring aid.
