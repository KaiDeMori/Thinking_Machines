# documentation/experience/thinking_visuals.md

The behaviours below are the ones `documentation/experience/thinking_visuals.md` states, in its words.

## Shorthands

- The thinking visuals are the scenes the person can step into while Otis thinks.
- Each belongs to a world: the shelf offers the worlds' styles, the panels edit their Settings, and the person saves custom styles.
- Shipped styles are the worlds' presets in code; custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob.
- The Settings are exactly the world's flat settings type.

## The worlds

- The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.

## The visual shelf

- Every caption part enters as text, never as markup.

## The panels

- New saves the current Settings as a new custom style.
- Update shows while the world runs a custom style it was started from.
- Update shows while the world runs a custom style New has just saved.
- Update saves the changes to the custom style the world runs.
- When the dialog of Update deletes the style, Update hides again.

## Custom styles

- The dialog opened by Update deletes the style.
- Custom styles are records in the IndexedDB store `custom_styles`.
