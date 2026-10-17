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

- A custom style record holds `style_id`, `world_id`, `display_name`, the optional `hotkey`, `created_at`, the emblem as an embedded Blob, and `settings`.
- `settings` is the world's flat settings object, stored opaque.
- Shipped styles are not stored.
- The shelf re-renders when the set changes.
- The dialog reports its outcome.
- Persistence is the caller's.
- Delete takes two clicks with a quiet second between them: a double-click turns it into Confirm delete and deletes nothing.
- The first click turns Delete into Confirm delete, and every click in the next second is ignored.
- A click after the quiet second deletes the style.
- Save glows in the quiet second and not after it.
- Without a click after the quiet second, Confirm delete turns back into Delete five seconds after the first click, and the next click turns it into Confirm delete again.
- Cancel, Escape and a backdrop click cancel while Delete reads Confirm delete, and nothing changes five seconds after the first click.
- Reroll, a change of the display name and a change of the shelf hotkey each turn Confirm delete back into Delete, and Save stops glowing.
- A world runs under a style context, shipped or a custom style's id.
- New saves the current settings as a new style, and the world adopts it.
- Update saves the name, the hotkey, the current settings and a fresh emblem.

## The performance hint and the WebGL notice

- When the renderer fires the context state unavailable or lost, the WebGL world answers with a quiet notice card at the top of the sky, writes one diagnostics log entry, and keeps the sky and the meadow running under the notice.
