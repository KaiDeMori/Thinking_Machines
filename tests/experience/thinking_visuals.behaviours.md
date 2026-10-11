# documentation/experience/thinking_visuals.md

The behaviours below are the ones `documentation/experience/thinking_visuals.md` states, in its words.

## Shorthands

- The thinking visuals are the scenes the person can step into while Otis thinks.
- Each belongs to a world: the shelf offers the worlds' styles, the panels edit their Settings, and the person saves custom styles.
- The meadow, hills with growing grass and flowers, is one shared component that grounds every cloud world.
- The visual shelf is the selection on the waiting screen.
- A custom style's button shows its emblem, a 128 px thumbnail painted from the Settings.
- The Meadow panel and the Clouds panel are the settings panels.
- A settings panel shows its friendly controls, a small hand-picked set of simple ones, and, while the world's expert flag is on, its expert controls as well.
- Shipped styles are the worlds' presets in code; custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob.
- The Settings are exactly the world's flat settings type.

## The worlds

- The catalog holds the shelf's worlds in `thinking_visuals`, in shelf order.
- The catalog holds the parked worlds in `parked_thinking_visuals`.
- `blank_screen` is a veil in the person's colour.
- The veil of `blank_screen` fades in on `start`.
- The veil of `blank_screen` fades out on `finish`.
- The rest state of `blank_screen` is the page itself.
- `blank_screen` has one control, the colour.
- The colour control of `blank_screen` sits in the veil's bottom-left corner.
- The colour control of `blank_screen` fades with the veil.
- The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.
- The shipped styles of `clouds_in_the_sky` are Cartoon, Fluffy, Turbulent, and Gooey.
- The shipped style of `fractal_clouds` is Natural.
- `fractal_clouds_WebGL` exposes the hardcoded values of `fractal_clouds` as real fields.
- The shipped style of `fractal_clouds_WebGL` is Natural (WebGL).
- `animated_typography` shows salient words from the conversation's earlier turns.
- `animated_typography` fetches the salient words through a thinking-time side-call.
- `animated_typography` animates the salient words over the theme background.
- When no Anthropic API key is stored, `animated_typography` shows the bare background.
- When the thinking-time side-call fails, `animated_typography` shows the bare background.
- `animated_typography` is parked out of the shelf.
- `away` shows the theme background.
- `away` shows a fixed suggestion to leave entirely.
- `away` is parked out of the shelf.
- `soundscape` shows one listening suggestion.
- `soundscape` fetches the listening suggestion through a thinking-time side-call.
- When no Anthropic API key is stored, `soundscape` shows a fixed sentence.
- When the thinking-time side-call fails, `soundscape` shows a fixed sentence.
- `soundscape` is parked out of the shelf.
- Every cloud world shows the meadow.
- The scene starts at an empty hill.
- Grass grows almost imperceptibly.
- Flowers start later than the grass.
- Flowers grow slower than the grass.
- Grass and flowers both cap into the Completed Scene.
- The Completed Scene outlasts the clearing sky.

## The visual shelf

- Every selectable visual is one button.
- A button is an image with a caption beneath.
- The person chooses the visual on the waiting screen.
- The top band of the shelf holds the shipped styles.
- The shipped styles in the top band are clustered by world in fixed order.
- The bottom band of the shelf holds the custom styles.
- The custom styles in the bottom band are listed with all worlds intermixed, in creation order.
- A thin seam between the top band and the bottom band shows once a custom style exists.
- Every shipped button stays in its place when a new custom style is added.
- A new custom style only grows the bottom band.
- The button of `blank_screen` shows a swatch of the current colour.
- Every shipped style's button shows its own prepared image (`{world_id}_{style_id}`).
- When a shipped style's prepared image is missing, its button shows the shared `Mode_placeholder` image in place of it.
- A custom style's button shows its emblem.
- A custom style's emblem is a 128 px thumbnail painted from the Settings.
- Every button also shows its world's `hint_icon` in the corner.
- The tooltip of the `hint_icon` is the world's `display_name`.
- The `hint_icon` pins its colour instead of the theme tokens.
- The `hint_icon` pins an emoji font family instead of the theme tokens.
- A symbol of the `hint_icon` that has a text form carries the emoji variation selector (`U+FE0F`).
- Every shipped button carries a fixed shelf hotkey.
- When the person gave a custom style a hotkey, the custom style carries that hotkey.
- When the person gave a custom style no hotkey, the custom style carries none.
- A shelf hotkey is one letter or one decimal digit.
- A shelf hotkey is stored in lower case.
- A shelf hotkey is unique among the buttons of the shelf.
- The button carries the shelf hotkey as `data-thinking-visual-hotkey`.
- When the caption contains the hotkey, its first matching character, compared without regard to case, is bold (`caption_with_hotkey`).
- When the caption does not contain the hotkey, " (X)" follows the caption in normal weight, with X the hotkey in upper case (`caption_with_hotkey`).
- When the caption does not contain the hotkey and the upper case of the hotkey is longer than one character, X in " (X)" is the hotkey in its own case (`caption_with_hotkey`).
- Every caption part enters as text, never as markup.

## The panels

- Each cloud world owns its panels: the Meadow panel, the Clouds panel, and the actions panel.
- The Meadow panel is in the top-left corner.
- The Clouds panel is in the bottom-right corner.
- The actions panel is centered on the top edge.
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
- The meadow stands full-grown while a settings panel is open.
- The meadow returns to its growth when the last settings panel closes.
- While a settings panel is open, the clouds hold still.
- A change of cloud count reconciles the population at once.
- The Clouds panel carries Animate, which lets the clouds move.
- The Clouds panel carries Respawn, which replaces the sky's clouds from the current Settings.
- The actions panel carries New and Update.
- New saves the current Settings as a new custom style.
- Update shows while the world runs a custom style it was started from.
- Update shows while the world runs a custom style New has just saved.
- Update saves the changes to the custom style the world runs.
- When the dialog of Update deletes the style, Update hides again.

## Custom styles

- The custom style dialog saves a custom style.
- In the custom style dialog, the person names the style.
- In the custom style dialog, the person may give the style a shelf hotkey.
- In the custom style dialog, the app paints the emblem of the style from the Settings.
- In the custom style dialog, Reroll paints the emblem anew.
- Save adds the style's button to the shelf's bottom band.
- The dialog opened by Update renames the style.
- The dialog opened by Update changes the style's hotkey.
- The dialog opened by Update saves the current Settings.
- The dialog opened by Update saves a fresh emblem.
- The dialog opened by Update deletes the style.
- A style carries its identity beside its Settings.
- The Settings hold only the engine's values.
- Custom styles are records in the IndexedDB store `custom_styles`.
- Each custom style record has its emblem embedded as a Blob.
- A custom style is one self-contained record.
