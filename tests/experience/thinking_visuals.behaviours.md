# documentation/experience/thinking_visuals.md

The behaviours below are the ones `documentation/experience/thinking_visuals.md` states, in its words.

## Shorthands

- The thinking visuals are the scenes the person can step into while Otis thinks.
- Each belongs to a world: the shelf offers the worlds' styles, the panels edit their Settings, and the person saves custom styles.
- The catalog holds the shelf's worlds in `thinking_visuals`, in shelf order, and the parked ones in `parked_thinking_visuals`.
- A parked world is reachable in the dev gallery, and moving its entry into `thinking_visuals` puts it on the shelf.
- The meadow, hills with growing grass and flowers, is one shared component that grounds every cloud world.
- The visual shelf is the selection on the waiting screen.
- Every selectable visual is one button — an image with a caption beneath — so the person chooses on the waiting screen, and the visual itself carries no selection.
- The shelf has two bands: a top band of the shipped styles, clustered by world in fixed order, and a bottom band of the custom styles, all worlds intermixed in creation order, with a thin seam between them that shows once a custom style exists.
- A custom style's button shows its emblem, a 128 px thumbnail painted from the Settings: recognition over fidelity.
- A shelf hotkey is one letter or one decimal digit, stored in lower case, and unique among the buttons of the shelf.
- The Meadow panel and the Clouds panel are the settings panels, and a world opens with them closed.
- A settings panel shows its friendly controls, a small hand-picked set of simple ones, and, while the world's expert flag is on, its expert controls as well.
- A style carries its identity beside its Settings, and the Settings hold only the engine's values.
- Shipped styles are the worlds' presets in code; custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob.

## The worlds

- The shelf offers the worlds held in `thinking_visuals`, in shelf order.
- A parked world is reachable in the dev gallery.
- `blank_screen` shows a veil in the person's colour.
- The `blank_screen` veil fades in on `start`.
- The `blank_screen` veil fades out on `finish`.
- The page itself is the rest state of `blank_screen`.
- The colour control, the one control of `blank_screen`, sits in the veil's bottom-left corner.
- The `blank_screen` colour control fades with the veil.
- The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.
- `clouds_in_the_sky` is the Bliss-style scene.
- The shipped styles of `clouds_in_the_sky` are Cartoon, Fluffy, Turbulent, and Gooey.
- `fractal_clouds` draws whole-sky noise displacement.
- `fractal_clouds` draws fractal cloud edges.
- The shipped style of `fractal_clouds` is Natural.
- `fractal_clouds_WebGL` draws the same clouds as `fractal_clouds`.
- `fractal_clouds_WebGL` exposes the hardcoded values of the SVG world `fractal_clouds` as real fields.
- The shipped style of `fractal_clouds_WebGL` is Natural (WebGL).
- `animated_typography` fetches salient words from the conversation's earlier turns through a thinking-time side-call.
- `animated_typography` animates the words over the theme background.
- When no Anthropic API key is stored, `animated_typography` shows the bare background.
- When the thinking-time side-call fails, `animated_typography` shows the bare background.
- `animated_typography` is parked out of the shelf.
- `away` shows the theme background.
- `away` shows a fixed suggestion to leave entirely.
- `away` is parked out of the shelf.
- `soundscape` shows one listening suggestion, fetched through a thinking-time side-call.
- When no Anthropic API key is stored, `soundscape` shows a fixed sentence.
- When the thinking-time side-call fails, `soundscape` shows a fixed sentence.
- `soundscape` is parked out of the shelf.
- `starfield` is parked.
- The meadow, hills with growing grass and flowers, is the ground of every cloud world.
- The scene starts at an empty hill.
- Grass grows almost imperceptibly.
- Flowers start later than the grass.
- Flowers grow slower than the grass.
- Grass and flowers both cap into the Completed Scene.
- The Completed Scene outlasts the clearing sky.

## The visual shelf

- The person chooses a visual on the shelf, which is the selection on the waiting screen.
- Every selectable visual is one button.
- Each button shows an image with its caption beneath.
- The top band of the shelf holds the shipped styles, clustered by world in fixed order.
- The bottom band of the shelf holds the custom styles, all worlds intermixed in creation order.
- A thin seam between the two bands shows once a custom style exists.
- Every shipped button keeps its place when a new custom style is added.
- The blank screen's button shows a swatch of the current colour.
- Every shipped style's button shows its own prepared image (`{world_id}_{style_id}`).
- When a shipped style's prepared image is missing, its button shows the shared `Mode_placeholder` image in place of it.
- A custom style's button shows its emblem.
- The emblem is a 128 px thumbnail.
- Every button also shows its world's `hint_icon` in the corner.
- The world's `display_name` is the tooltip of the `hint_icon`.
- The `hint_icon` pins its colour instead of using the theme tokens.
- The `hint_icon` pins an emoji font family instead of using the theme tokens.
- In the `hint_icon`, a symbol that has a text form carries the emoji variation selector (`U+FE0F`).
- Every shipped button carries a fixed shelf hotkey.
- A custom style carries the hotkey the person gave it.
- A custom style the person gave no hotkey carries none.
- A shelf hotkey is one letter or one decimal digit.
- A shelf hotkey is stored in lower case.
- A shelf hotkey is unique among the buttons of the shelf.
- The button carries the hotkey as `data-thinking-visual-hotkey`.
- In `caption_with_hotkey`, when the caption contains the key, its first matching character, compared without regard to case, is bold.
- In `caption_with_hotkey`, when the caption does not contain the key, " (X)" follows the caption in normal weight, with X the key in upper case.
- In `caption_with_hotkey`, when the caption does not contain the key and the key's upper case is longer than one character, X is the key in its own case.
- Every caption part enters as text, never as markup.

## The panels

- Each cloud world has the Meadow panel in the top-left corner.
- Each cloud world has the Clouds panel in the bottom-right corner.
- Each cloud world has the actions panel centered on the top edge.
- A world opens with the settings panels closed.
- `M` toggles the Meadow panel.
- `C` toggles the Clouds panel.
- The actions panel shows while at least one settings panel is open.
- While a settings panel is open, a frame-rate readout shows in the world's bottom-left corner.
- A settings panel shows its friendly controls.
- While the world's expert flag is on, a settings panel shows its expert controls as well.
- The expert controls take their places among the friendly controls in the panel's order.
- The friendly controls shift when the expert controls appear.
- `E` toggles the world's expert flag for all its panels at once.
- The expert flag starts off.
- The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.
- While a settings panel is open, the person can edit the Settings.
- While a settings panel is open, the scene is completed and frozen.
- Every control applies live.
- The meadow stands full-grown while a panel is open.
- The meadow returns to its growth when the last panel closes.
- While a settings panel is open, the clouds hold still.
- A change of cloud count reconciles the population at once.
- Animate, in the Clouds panel, lets the clouds move.
- Respawn, in the Clouds panel, replaces the sky's clouds from the current Settings.
- The actions panel carries New and Update.
- New saves the current Settings as a new custom style.
- Update shows while the world runs a custom style it was started from.
- Update shows while the world runs a custom style New has just saved.
- Update saves the changes to the custom style the world runs.
- When the dialog opened by Update deletes the style, Update hides again.

## Custom styles

- The custom style dialog saves a custom style.
- In the custom style dialog, the person names the style.
- In the custom style dialog, the person may give the style a shelf hotkey.
- In the custom style dialog, the app paints the style's emblem from the Settings.
- In the custom style dialog, Reroll paints the emblem anew.
- Save adds the style's button to the shelf's bottom band.
- The dialog opened by Update renames the style.
- The dialog opened by Update changes the style's hotkey.
- The dialog opened by Update saves the current Settings.
- The dialog opened by Update saves a fresh emblem.
- The dialog opened by Update deletes the style.
- Custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob.
