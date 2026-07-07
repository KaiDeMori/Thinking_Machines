# Visuals nomenclature — the quick-reference card

The terminology for the driver/author split in the visual worlds (SQ08). Extends the glossary in `thinking_visuals.md` (World, Settings, Style, Mode, Shelf, Panel, Driver, Pace); those terms keep their meanings. This card is the reference when we adjust the vocabulary.

## The core principle

A Style describes exactly one state: the completed scene. Pace is invariant (module constants) and the t=0 state is fully derived from the settings, so nothing time-shaped is authorable. Authoring therefore never needs time controls; it edits Settings, presented in the completed regime.

## The two roles

- Driver — owns Scene Time and the transport events (Reset Scene, Complete Scene, Finish, Freeze). The end-user never operates it; the app does, and the gallery is its dev remote.
- Author — owns Settings only. Active while any panel UI is visible; edits apply live against the completed scene.

## Transport

- Scene Time — the driver's clock. Starts at zero on Reset Scene, advances by stepped simulation time; time scale multiplies the step.
- Reset Scene — everything to the initial state, Scene Time to zero: growth restarts from nothing, the cloud population is placed anew. Also the author's replay: watch the growth journey under the current settings.
- Complete Scene — jump the scene into its completed regime. Composed of Complete Growth and Complete Clouds.
- Complete Growth — the growth scalars snap to the style's targets.
- Complete Clouds — the cloud population becomes the steady state the settings describe: target count, spread across the sky, per-cloud ages and phases varied. Constructible by placement; no waiting for drift-in.
- Finish — the event that ends the scene: ramp_down, then dispose. "Complete" always means the mature regime; "finish" always means the end. The two are never synonyms.
- Freeze — presentation holds via a zero step; nothing resets, resume continues seamlessly. A pure transport nicety with no authoring meaning; it does not gate editing.

## States of a scene

- Growing — Scene Time passes, grass and flowers climb toward their targets, the cloud population ramps.
- Completed scene — the regime the scene converges to: growth done, cloud population steady, only the clouds still change. A regime, not a frame — clouds keep drifting.
- Frozen — presentation halted by Freeze.

## Author mode

- Entry — the first panel UI becomes visible: the timeline's growth state is remembered, the scene is completed (Complete Growth always; Complete Clouds only when the population is not already in the steady regime), controls apply live.
- Exit — the last panel UI closes: the remembered growth state is restored (clamped to targets that were lowered below it) and the timeline continues. Clouds are not rewound — they are stochastic and the regime is unchanged.
- Respawn Clouds — the authoring aid: re-roll the population from the current settings (a manual Complete Clouds), for edits that otherwise only show on newly entering clouds.
- New / Update — mint or overwrite a custom style from the current settings. Image capture happens in the completed scene by construction — the representative state, guaranteed.

## Retired vocabulary

- "Pause to edit", the read-only-while-running rule, and Play/Pause as the gateway to editing — dissolved; author mode is always live.
- "Replay" — the action is Reset Scene; the word is not used.
- "Max Growth" — superseded by the completed scene, which includes the clouds.
