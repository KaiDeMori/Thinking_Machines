# Polish

Works, but could look, feel, or read better — small deliberate improvements, plus the deferred M3 polish backlog. Pull from here whenever the moment is right.

## little space above continue

## zeige es mir -> Weiter
or better "Antwort zeigen"?

## back to home button

the Back to Home sits at a strange position.
Maybe we should find a permanent place for that button.
Currently it is always at a different position, depending on what page is shown.

## Configuration button

It needs to find its place in the UI. stable.
Currently it shows up next to all kinds of buttons (since we ignored that so far 😁)

## disable spellcheck

We must disable spellcheck for **all** input fields.

## WebGL button

- rename webgl button to "Natural (WebGL)"
- ideally only show if webgl is available

## first cloud is special

In all cloud worlds, we spawn the first cloud outside the viewport (to the right). This works nicely, but it can take too long until the first cloud appears.
This means we have to treat the very first cloud we spawn extra and make sure it spawns close to the viewport edge and not too far off to the right.

## Input box and column sizing

We currently have basically a "column in the middle" that defines the width of displayed text (chat & prompt box).
We need two more toggle buttons.
- "toggle full-width" button that toggles the whole columng between the current default setting and 90% page width.
- "toggle input height" button that toggles the height of the input box between current default and "nearly fullscreen" (meaning 90% height).

The prompt box itself wants a maximize/minimize(normal) toggle button that maximizes width and makes it higher; exact values will be tuned by me.

## Deferred M3 polish

M3 (the experience layer) is built and verified; these are the polish items we deliberately **moved out** so M4 could start. This is a **backlog, not a milestone** — pull from it whenever the moment is right.

### Themes

Three new themes, added in one go:

- `minimal black-on-white` (positive-bias) — true white `#FFF`, true black `#000`.
- `minimal white-on-black` (negative-bias) — true black `#000`, true white `#FFF`.
- `ancient` — currently named only in a code comment and falling back to the default; build it for real.

The two minimal ones are intended to be the first options in the list. Themes are chosen on the shared appearance step (already built — it hosts the fonts and size too, with a live preview and an OK to continue, identical in onboarding and Config → Appearance); the new themes slot into that existing chooser.

### Visual representation

Show the mugshots in the selection UI. Each visual representation has a prepared picker image (`public/visual_representations/{soki,hypa}/visual_representation_picker.avif`), but the selection step renders text buttons only right now. Show the image above each button (onboarding step and the Appearance page).

When this lands, extend the warmer to preload the picker images too: today `preload_representation_scenes` (and the first-run preload) deliberately skip `visual_representation_picker` because nothing renders it. See `technology.md` (fonts & asset preloading).

### Thinking visuals

- Tune the authored copy that drives the visuals — `src/thinking_visuals/prompts/*.md` (the salient-words instruction and the away invitation). Hand-tuned, by feel.
- Away personalization (via the quick Haiku call, drawing on the notebook) stays a static invitation until the notebook holds enough about the person. The architecture is ready for it.

### i18n

German authored prose native-speaker review — the onboarding intro/welcome copy, the whimsical theme/greeting labels, and the four Topic-start intent questions are a first-pass draft. Continuous craft, not a gate.
