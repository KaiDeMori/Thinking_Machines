# documentation/experience/cloud_worlds.md

The behaviours below are the ones `documentation/experience/cloud_worlds.md` states, in its words.

## Shorthands

- The three cloud worlds are `clouds_in_the_sky`, `fractal_clouds` and `fractal_clouds_WebGL`.
- A custom style is one record in the IndexedDB store `custom_styles`.
- The expert flag is the world's flag that `E` toggles, between friendly and expert.

## The panels

- The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.

## Custom styles

- A custom style record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.
- Persistence is the caller's.
- The first click turns Delete into Confirm delete, and every click in the next second is ignored.
- Without a click after the quiet second, Confirm delete turns back into Delete five seconds after the first click, and the next click turns it into Confirm delete again.
- New saves the current settings as a new style, and the world adopts it.
- Update saves the name, the hotkey, the current settings and a fresh emblem.
