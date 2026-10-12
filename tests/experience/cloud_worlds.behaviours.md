# documentation/experience/cloud_worlds.md

The behaviours below are the ones `documentation/experience/cloud_worlds.md` states, in its words.

## Shorthands

- The three cloud worlds are `clouds_in_the_sky`, `fractal_clouds` and `fractal_clouds_WebGL`.
- The WebGL world is `fractal_clouds_WebGL`.
- The meadow is the hills with growing grass and flowers that ground every cloud world.
- A custom style is one record in the IndexedDB store `custom_styles`.
- Shipped styles are the worlds' presets in code.
- The expert flag is the world's flag that `E` toggles, between friendly and expert.

## The frame loop

- The loop calls the world's step once per rendered frame, with the step in seconds.

## The panels

- The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.

## Custom styles

- `settings` is the world's flat settings object, stored opaque.
- Shipped styles are not stored.
- A world runs under a style context, shipped or a custom style's id.

## The performance hint and the WebGL notice

- When the renderer fires the context state unavailable or lost, the WebGL world answers with a quiet notice card at the top of the sky, writes one diagnostics log entry, and keeps the sky and the meadow running under the notice.
