# Custom styles

The user-saved thinking-visual styles: a person tunes a cloud world in Author Mode, names the look, and it becomes a permanent button on their shelf. Built end to end. The visual design (the shelf, the glossary, the wrapper concept) is in `thinking_visuals.md`; the world/panel machinery it rides on is in `cloud_worlds_consolidation.md`. This doc is the feature's data model and control flow.

## The wrapper

One saved style is a self-contained record (`src/storage/custom_style_store.ts`, `Stored_custom_style`): `style_id` (a `crypto.randomUUID()`), `user_id`, `world_id`, `display_name`, the optional `hotkey` (the style's shelf hotkey, in lower case as `hotkey_from_character` returns it; the property is absent when the style has none, and `build_custom_style_record` and `validate_stored_custom_style` add it only when it is defined), `created_at` (ISO), the captured `image_blob` (a Blob, embedded — no separate image key or namespace), and `settings` (the world's flat engine object, stored opaque and cast back to the world's own type on load). The shipped/user distinction is not stored: the cache projects `origin: "user"` onto every saved style (`Custom_style_entry`), and shipped styles are the worlds' own `shipped_*_styles()` presets. Because settings is exactly the engine's flat shape, adding or removing a knob is a single change and a style stays one self-contained JSON object.

The pace invariant holds here: pace fields never live in settings, so a save cannot capture them and no custom style can change how a world breathes.

## The store and the cache

Records persist in the `custom_styles` IndexedDB store, keyed by `style_id` with a `by_user` index (`platform/data_and_storage.md`). Over that store sits an in-memory cache (`custom_styles.ts`): custom styles are few and change one at a time, so the whole current-user set lives in memory and the shelf reads it synchronously.

`load_custom_styles_for_user` is the one asynchronous entry point — it replaces the held set, revoking the previous image object-URLs — and runs at boot, at onboarding promotion, and on user switch (`load_custom_styles_for_current_user`, whose user is resolved by `custom_style_user.ts`: the current user, or a stable gallery stand-in when none exists). Every reader afterwards is synchronous: `all_custom_styles` (all worlds, creation order — the shelf's user band) and `custom_styles_for_world`, both built on the pure, unit-tested `select_world_styles`. `subscribe` lets the shelf re-render when the set changes; each image is an object-URL over its Blob, minted on load and revoked on replace or delete.

## The emblem

A style's image is an emblem, not a screenshot: it is painted offline from the settings and a seed (`thumbnail/thumbnail.ts`), 128 px square, and the live scene is never involved. Per-world painters (`thumbnail_painters`) turn settings into a canvas-2D approximation — `clouds_in_the_sky` and `fractal_clouds` each have one, and `fractal_clouds_WebGL` reuses the fractal painter since its settings are a field-superset. `world_has_thumbnail` gates the feature: a world without a painter has no custom styles. The emblem is stored as a WebP Blob (`canvas_to_blob`); recognition over fidelity.

## The dialog

Save and rename/delete run through one modal (`custom_style_dialog.ts`), mounted into the world's shadow root so it wears the world's look. It previews the emblem, offers Reroll 🎲 (a new seed, repaint), takes the name (required before Save enables), takes the shelf hotkey, and in edit mode adds a two-step Delete confirm. The hotkey row sits directly under the name: a `label` holding the word "Hotkey" and a one-character input (`maxLength` 1), untranslated like every string of the dialog. `judge_hotkey_entry` (`thinking_visual_hotkeys.ts`) reads the input against the caller's `taken_hotkeys`: empty is no hotkey; one letter or one decimal digit that no other button carries is accepted, in lower case; anything else is rejected, which sets `data-rejected="true"` on the input — a border in the dialog's red, `#b3261e` — and disables Save, with no message. Save reports the accepted hotkey, or `undefined` for none. The emblem is painted on a document-level scratch canvas — where the capture path's SVG filters, injected into `document.body`, resolve — and shown via `drawImage`, so nothing depends on filter references resolving inside the shadow root. The dialog owns the keyboard while open (it stops keydown propagation) so the world's `M`/`C`/`E` panel hotkeys do not fire behind it; ESC and backdrop click both cancel through one teardown path. The dialog only reports its outcome — persistence is the caller's.

## The controller and the world binding

A world runs under a `Style_context` (`custom_style_controller.ts`): `{ origin: "shipped" }` or `{ origin: "user"; style_id }`, held as mutable state. The actions panel shows New always and Update only when a user style is loaded. `begin_save_new` opens the create dialog and, on save, mints the record and returns the new `style_id` — which the world adopts, so a session started from a shipped style becomes that user style. `begin_edit` opens the edit dialog: Save updates the record (new name, new hotkey, current settings, freshly captured emblem), Delete removes it and releases the binding back to shipped. Every run resolves to a `Custom_style_outcome` (`saved` / `updated` / `deleted` / `cancelled`).

Both runs hand the dialog the hotkeys the style cannot take: every shipped hotkey (`all_shipped_hotkeys`) and the hotkey of every other saved style of the user, across all worlds. `begin_edit` pre-fills the edited style's own hotkey and leaves it out of that set; `begin_save_new` starts empty, so New from a loaded user style never copies its hotkey. `update_custom_style` takes `hotkey` as a required key, unlike `display_name` and `settings`, and `undefined` removes the hotkey. Deleting a style frees its hotkey with it.

## The shelf

Saved styles land in the shelf's bottom band, all worlds intermixed in creation order, beneath the fixed top band of shipped styles (`thinking_visual_shelf.ts`). A saved button carries its emblem as the image and its name as the caption, with its shelf hotkey shown by the caption rules of `thinking_visuals.md` (The shelf); the world it belongs to travels in the emblem, so mixing worlds in one band stays position-stable. The full two-band layout is described in `thinking_visuals.md` (The shelf).
