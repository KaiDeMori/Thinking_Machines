# Visuals nomenclature

Extends the glossary in `thinking_visuals.md`; those terms keep their meanings.

Core principle: a Style describes exactly one state — the Completed Scene.

## Driver

Owns Scene Time and the transport events. Operated by the app and the gallery, never by the end-user.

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
