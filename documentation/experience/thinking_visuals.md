# Thinking visuals

The thinking visuals are the scenes the person can step into while Otis thinks. Each belongs to a world: the shelf offers the worlds' styles, the panels edit their Settings, and the person saves custom styles.

## The worlds

Source folder: `src/thinking_visuals/`.

The catalog holds the shelf's worlds in `thinking_visuals`, in shelf order, and the parked ones in `parked_thinking_visuals`. A parked world is reachable in the dev gallery, and moving its entry into `thinking_visuals` puts it on the shelf.

- `blank_screen` — the base visual: a veil in the person's colour, fading in on `start` and out on `finish`, so the page itself is its rest state. Its one control, the colour, sits in the veil's bottom-left corner and fades with it; the colour is stored as the preference `otis_dio_blank_screen_color`. No panel, no styles.
- `clouds_in_the_sky` — the Bliss-style scene, with the shipped styles Cartoon, Fluffy, Turbulent, and Gooey.
- `fractal_clouds` — the SVG photoreal cloud engine: whole-sky noise displacement and fractal cloud edges, drawn through the world's own SVG filters. Its shipped style is Natural.
- `fractal_clouds_WebGL` — the GPU sibling of `fractal_clouds`: the same clouds and shared population engine, drawn on a baked noise texture, with the SVG world's hardcoded values exposed as real fields. Its shipped style is Natural (WebGL).
- `animated_typography` — salient words from the conversation's earlier turns, fetched through a thinking-time side-call and animated over the theme background; when no Anthropic API key is stored or the call fails, it shows the bare background. Built; parked out of the shelf.
- `away` — the theme background and a fixed suggestion to leave entirely. Built; parked out of the shelf; no panel, no styles.
- `soundscape` — one listening suggestion, fetched through a thinking-time side-call, or a fixed sentence when no Anthropic API key is stored or the call fails. Built; parked out of the shelf.
- `starfield` — finished in another workspace; parked.

The meadow, hills with growing grass and flowers, is one shared component that grounds every cloud world. The scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into the Completed Scene, which outlasts the clearing sky. Change too slow to watch rewards leaving and returning.

## The shelf

Source folder: `src/thinking_visuals/`.

The shelf is the selection on the waiting screen. Every selectable visual is one button — an image with a caption beneath — so the person chooses on the waiting screen, and the visual itself carries no selection. The shelf has two bands: a top band of the shipped styles, clustered by world in fixed order, and a bottom band of the custom styles, all worlds intermixed in creation order, with a thin seam between them that shows once a custom style exists. The split keeps every shipped button in its place, since a new custom style only grows the bottom band, and mixing worlds costs nothing, since a custom style's emblem carries its world.

The blank screen's button shows a swatch of the current colour. Every shipped style's button shows its own prepared image (`{world_id}_{style_id}`), with the shared `Mode_placeholder` image in place of a missing one. A custom style's button shows its emblem, a 128 px thumbnail painted from the Settings: recognition over fidelity. Every button also shows its world's `hint_icon` in the corner, with the world's `display_name` as its tooltip. The icon pins its colour and an emoji font family instead of the theme tokens, and a symbol that has a text form carries the emoji variation selector (`U+FE0F`), so a bundled reading font cannot draw its own glyph for it.

Every shipped button carries a fixed shelf hotkey. A custom style carries the hotkey the person gave it, or none. A shelf hotkey is one letter or one decimal digit, stored in lower case, and unique among the buttons of the shelf. The button carries it as `data-thinking-visual-hotkey`, and the caption shows it by two rules (`caption_with_hotkey`): when the caption contains the key, its first matching character, compared without regard to case, is bold; otherwise " (X)" follows the caption in normal weight, the key in upper case, or in its own case when its upper case is longer than one character. Every caption part enters as text, never as markup.

## The panels

Source folder: `src/thinking_visuals/panels/`.

Each cloud world owns its panels: the Meadow panel in the top-left corner, the Clouds panel in the bottom-right corner, and the actions panel centered on the top edge, where there is more sky than hill to spare. The Meadow panel and the Clouds panel are the settings panels, and a world opens with them closed. `M` toggles the Meadow panel and `C` the Clouds panel; the actions panel shows while at least one settings panel is open. While a settings panel is open, a frame-rate readout shows in the world's bottom-left corner.

A settings panel shows its friendly controls, a small hand-picked set of simple ones, and, while the world's expert flag is on, its expert controls as well. The expert controls take their places among the friendly ones in the panel's order, so the friendly controls shift when the expert controls appear. `E` toggles the world's expert flag for all its panels at once; the flag starts off and is stored per world in the preference `otis_dio_expert_world_ids`. Every control declares its panel and whether it is friendly, so moving a control between the two sets is a one-field change.

While a settings panel is open, the person can edit the Settings, and the scene is completed and frozen. Every control applies live. The meadow stands full-grown while a panel is open and returns to its growth when the last panel closes. The clouds hold still, a change of cloud count reconciles the population at once, and the Clouds panel carries Animate, which lets the clouds move, and Respawn, which replaces the sky's clouds from the current Settings. Animate is off whenever a panel opens.

The actions panel carries New and Update. New saves the current Settings as a new custom style. Update shows while the world runs a custom style, one it was started from or one New has just saved, and saves the changes to that style; its dialog also deletes the style, and Update then hides again.

## Custom styles

Source folders: `src/thinking_visuals/`, `src/storage/`.

The custom style dialog saves a custom style: the person names it and may give it a shelf hotkey, the app paints its emblem from the Settings, and Reroll paints it anew. Save adds the style's button to the shelf's bottom band. The dialog opened by Update renames the style, changes its hotkey, saves the current Settings and a fresh emblem, or deletes the style.

A style carries its identity beside its Settings, and the Settings hold only the engine's values. Shipped styles are the worlds' presets in code; custom styles are records in the IndexedDB store `custom_styles`, each with its emblem embedded as a Blob. The Settings are exactly the world's flat settings type, so adding or removing a field is a single change, and a custom style is one self-contained record.

Pace — the ramp-up, ramp-down, and growth timing — is module constants and never part of the Settings: a custom style cannot capture it, and no custom style can change how a world breathes.
