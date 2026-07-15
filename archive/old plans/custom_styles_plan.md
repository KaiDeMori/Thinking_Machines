# Custom styles — build plan

The build plan for the custom-styles step that closes visual-worlds slice 1: Save mints a per-user style (naming dialog + offline emblem capture), the shelf picks up user styles, and rename/delete exist for user-owned styles. Standalone for now; folds into `cloud_worlds_consolidation.md` once the design settles.

Design source: `thinking_visuals.md` (Custom styles, The shelf) and `visuals_nomenclature.md`. This doc records the architecture and the sequenced build; the code is ground truth where they disagree.

## Principles carried in

- The thumbnail is a hand-authored emblem of a style, not a screengrab of the live scene. The live clouds are DOM/CSS (`clouds_in_the_sky`) and SVG (`fractal_clouds`), not canvas, so there is nothing to grab; the emblem is a separate offline canvas driven only by Settings, tuned per world, starting simple.
- A Style is `World + Settings, named`. Identity is a generated `style_id`, never the user's name; names may collide, ids do not.
- Cleanest over fastest. Custom styles and their images load fully at startup; the only runtime mutations are add / update / delete, always one style at a time, never a mass operation.
- The store, the dialog, and the capture are shared machinery used by both cloud worlds; the dialog is world-hosted for its look — mounted into the active world's shadow root and styled by the world's sheets, never the app theme — and the per-world specifics (the emblem painter, the settings shape) stay owned by the world.

## Architecture at a glance

Data flow for Save. The world holds the current `Style_context` as mutable state, not just a mount-time argument. Opening a panel enters Author Mode and shows the actions panel; New is always present, Update only while the binding's origin is `user`. New reads the live authored settings and calls the controller with the world's shadow host, the world id, and the settings; the controller resolves the user id, opens the dialog in that host, and paints the preview from the settings and a rerollable seed. On commit the controller captures the emblem to a Blob and calls the cache's `save_new_custom_style`, which mints the `style_id`, writes one record to the per-user store, and notifies; the controller returns the new `style_id`, and the world adopts it into its binding so Update now targets it. Update runs the same dialog in edit mode against an existing `style_id` — name pre-filled, emblem re-painted from the current settings — and calls `update_custom_style`. Delete, behind a two-step confirm in edit mode, calls `delete_custom_style`, and the world releases its binding back to New-only. Every notify re-renders the shelf's custom clusters.

Two seams keep this robust against the environment. The emblem is painted on a document-level scratch canvas via the proven capture path (`paint_thumbnail` + `canvas_to_blob`), whose SVG filter elements live in `document.body`; the dialog's preview is drawn from that canvas's pixels rather than painting inside the shadow root, so the filter references resolve exactly as they do in the gallery no matter where the dialog is mounted. And the user id is `read_current_user_id()` with a fixed synthetic fallback for the dev gallery, resolved in one helper so a save always targets the same id the shelf loaded.

New modules:

- `src/storage/custom_style_store.ts` — the IndexedDB CRUD for `Stored_custom_style`, plus pure helpers (`mint_style_id`, record building) that are the unit-tested surface. Follows the existing store pattern (open, transact, close per call).
- `src/thinking_visuals/custom_styles.ts` — the in-memory cache: loads a user's styles at startup, owns the image Object URLs, exposes synchronous readers (`custom_styles_for_world`) and a subscribe/notify seam, and drives the store writes on add / update / delete.
- `src/thinking_visuals/visuals/meadow_flora.ts` — the flora primitives extracted for reuse: the flower palette and colour helpers (`hex_to_hsl`, `nudge_flower_color`) and the two draw functions (`draw_blade`, `draw_flower`) made pure. Imported by the paint worker, by `meadow.ts` for its colour construction, and by the thumbnail painters.
- `src/thinking_visuals/thumbnail/thumbnail.ts` — the capture surface: the per-world emblem-painter registry keyed by `world_id`, `paint_thumbnail(context, world_id, settings, seed)`, `canvas_to_blob(canvas)`, and the `thumbnail_size` constant (128).
- `src/thinking_visuals/thumbnail/clouds_in_the_sky_thumbnail.ts` and `fractal_clouds_thumbnail.ts` — the two emblem painters (a puff-cluster silhouette and a soft displaced blob over a meadow strip).
- `src/thinking_visuals/custom_style_dialog.ts` + `src/styles/custom_style_dialog.css` — the create/edit/delete modal, mounted into the active world's shadow host and styled by its own sheet carried into that shadow root beside the world's other sheets, so it wears the world look. Preview canvas (drawn from the scratch capture), reroll, name field (placeholder `<Title>`, Save disabled until non-empty), Save/Cancel, and a two-step Delete in edit mode. World-agnostic: it takes the host, the world id, the mode, the initial name, and the settings, and returns name-plus-Blob on commit.
- `src/thinking_visuals/custom_style_controller.ts` — `begin_save_new(host, world_id, settings)` and `begin_edit(host, style_id, world_id, settings)`, each resolving the target user, running the scratch-canvas capture, driving the store-backed cache, and returning the outcome so the world can rebind: a saved `style_id`, an update, a delete, or a cancel. Ties dialog, capture, and cache together.
- `src/thinking_visuals/custom_style_user.ts` — `resolve_custom_style_user_id()`: `read_current_user_id()` with a fixed synthetic gallery fallback. A lean module (imports user_store only) so the cache and the controller both use it without a cache→controller cycle.

Modified modules:

- `src/storage/indexed_db.ts` — bump `database_version` to 2, add `custom_styles_store_name` keyed by `style_id` with a `by_user` index, create it in `onupgradeneeded`.
- `src/thinking_visuals/visuals/meadow_paint_worker.ts` and `meadow.ts` — import the extracted flora primitives instead of holding them.
- `src/thinking_visuals/visuals/clouds_in_the_sky.ts` and `fractal_clouds.ts` — accept an optional `style_context` (trailing, after `seed`, defaulting to `{ origin: "shipped" }`) and hold it as mutable state. They carry the dialog's sheet into their shadow root, register New (always) and Update (shown only while origin is `user`) on the actions panel via `panel: undefined`, and pass their shadow host to the controller. New adopts the returned `style_id`; Delete releases the binding; the actions panel's Update visibility follows the binding.
- `src/thinking_visuals/thinking_visual_shelf.ts` — a two-band shelf: `shipped_clusters()` for the fixed per-world top band, and `user_style_buttons()` (over the cache's `all_custom_styles()`) for the intermixed user bottom band, separated by a seam; each custom button's `create()` binds its `style_context`, and the shelf re-renders on cache change.
- `src/thinking_visuals/panels/world_panels.ts` — a small addition so a world can toggle an action's visibility at runtime: `World_panel_action` gains a stable key and `World_panels` exposes a setter. Update registers hidden and appears when the binding becomes user-origin.
- `src/main.ts`, the onboarding-promotion path (`name_step.ts`), and the user switcher (`users_page.ts`) — call `load_custom_styles_for_current_user()` once the current user is known or changes, so the shelf has the cache when it renders.

## Data shapes

The stored record embeds the image Blob directly — structured clone carries Blobs — which collapses the design doc's `image_key` indirection into one atomic write. `origin` is implicit in this store (everything here is user-origin), so it is not stored; the cache adds it back.

```
interface Stored_custom_style {
  style_id: string;
  user_id: string;
  world_id: string;
  name: string;
  image_blob: Blob;
  settings: object;   // the world's flat settings object; the world casts on load
}
```

The cache entry is the record plus a live `image_url` (Object URL) and `origin: "user"`.

The identity threaded into a world:

```
type Style_context =
  | { origin: "shipped" }
  | { origin: "user"; style_id: string };
```

The world factories gain it as a trailing optional argument after `seed`, defaulting to `{ origin: "shipped" }`, and hold it as mutable state: New adopts the minted `style_id` and Delete releases it, so a session started from a shipped style can become a user style, and back, without a remount. New is offered unconditionally; Update only while `origin === "user"`, targeting that `style_id`.

## Build order

Each step ends at a green gate (`tsc` / suite / build) and, where it has a runtime surface, a gallery or in-app check. Steps are sequenced so a working scene is never broken for long. All seven steps are built; see Progress, below.

1. The store and the cache, headless. Add the object store and version bump; write `custom_style_store.ts` and `custom_styles.ts` with the subscribe seam and Object-URL lifecycle. No UI yet. Verify: unit tests for the pure helpers (id minting, record building, the world-grouping and creation-order of `custom_styles_for_world`) by seeding the cache directly; `tsc`/suite/build green.

2. The flora extraction. Move the colour helpers and the two draw functions into `meadow_flora.ts`, parameterising the growth scales and the gradient cache; repoint the worker and `meadow.ts`. This touches the verified, performance-sensitive paint path, so it stands alone. Verify: the meadow paints identically in the gallery and the probe page; suite/build green.

3. The thumbnail capture. The registry and `paint_thumbnail` / `canvas_to_blob`, then the two emblem painters, starting simple — a recognizable cloud silhouette per world over a few flowers and tufts, honouring the settings that read at a glance (flora look colours, cloud count/size feel, and the coarse cloud character). Verify: a throwaway gallery button that paints an emblem into a visible canvas and rerolls, eyeballed for both worlds; iterate the hyper-parameters here.

4. The dialog, world-hosted. `custom_style_dialog.ts` builds the modal and `custom_style_dialog.css` becomes a world-domain sheet the cloud worlds carry into their shadow roots. The dialog mounts into a passed host, paints its preview from a document-level scratch capture, rerolls the seed, edits the name (placeholder `<Title>`, Save disabled until non-empty), and in edit mode offers a two-step Delete. Verify from a temporary gallery hook inside a mounted world: create and edit round-trip, the modal wears the world look, ESC and Cancel dismiss without writing. Settle here whether the modal is a `<dialog>`/`showModal()` or a plain positioned overlay in the shadow root, by what behaves — the top-layer-in-shadow-root and `::backdrop` handling is the thing to check.

5. The controller, the live binding, and the world wiring. `custom_style_controller` composes dialog + scratch capture + cache and returns the outcome. Add `style_context` to both world factories as mutable state, register New/Update on the actions panel (top-centre, via `panel: undefined`), thread the shadow host to the controller, and wire adopt-on-new / release-on-delete through the panels' new action-visibility setter. Resolve the user id in one helper (`read_current_user_id()` with the synthetic gallery fallback). Verify in the gallery: New opens the dialog and saves; the cache gains the style and the actions panel now shows Update targeting it; Update re-saves; Delete removes it and Update disappears; a shipped-style mount shows New only.

6. The shelf. `shelf_clusters()` appends the cache's custom styles per world in creation order; each custom button's `create()` binds `{ origin: "user", style_id }` (the world casts the stored settings on load) and its image is the cache's Object URL; the shelf subscribes and re-renders on change. Kick off the cache load for the resolved user at app boot and after onboarding promotion. Verify in-app end to end: author a style, Save, leave the world and see the button on the waiting-screen shelf, select it, confirm the world mounts with Update available, Update it, then Delete it and watch the button leave.

7. Emblems for the shipped styles. With capture in hand, replace the shared `Mode_placeholder` on the shelf with a per-style emblem for every shipped style — the four cloud modes and Fractal's Natural — painted through the same painter, so shipped and custom read as one system; the styleless worlds (`animated_typography`, `away`) keep their own images. Emblems for all, not scene captures. The last thread of the slice; it can trail the rest.

## Decisions locked

- Per-style store keying (`style_id` key, `by_user` index); the image Blob embedded in the record; `image_key` dropped from the design shape.
- The IndexedDB version bump to 2 happens now; no migration, per the tabula-rasa rule.
- One dialog does create, edit (rename + re-capture), and delete; Delete lives there rather than on the shelf for v1.
- The thumbnail is a per-world emblem painter driven by Settings and a rerollable seed, sharing the meadow's flora primitives; recognition over fidelity.
- The emblem honours settings through an intermediate params layer (`thumbnail_params.ts`): a per-world Settings→thumbnail mapping with every scaling constant in one tunable block. Counts compress-and-clamp, sizes/opacity/filters scale to emblem size, churn shows as a static deformation, and the cloud effects reuse the worlds' SVG filters via `context.filter` (`thumbnail_filters.ts`, configured per capture); motion-only fields stay out.
- Identity threads as `Style_context` on the world factory; the world owns its New/Update actions and calls the controller directly (matching how the panels already call the user store directly).
- The dialog is world-owned chrome: mounted into the active world's shadow host and styled by its own sheet carried into the shadow root, so it wears the world look, not the app theme. Consequence: naming, re-emblem, and delete are reachable only from the in-scene expert UI — there is no app-level or shelf-level style-management surface, and the once-considered per-button shelf delete is a principled no.
- The world's `Style_context` is live, not mount-time only: New adopts the minted `style_id` (Update then targets it), Delete releases it back to New-only, and the actions panel reflects the binding.
- Update opens the dialog in edit mode (name pre-filled, emblem re-painted from the current settings) rather than a silent one-click overwrite; one dialog is the single home for name, emblem, save-over, and delete. Delete sits behind a two-step confirm.
- The user id is `read_current_user_id()` with a fixed synthetic fallback for the dev gallery, resolved in one helper and shared by the boot load and the controller so a save targets the id the shelf loaded.
- The emblem is painted on a document-level scratch canvas (the proven capture path, filters in `document.body`) and shown in the dialog as pixels, decoupling where the emblem is painted from where the dialog is styled.
- Shipped shelf images are emblems too — emblems for all, not scene captures.
- Names may collide; the name field is empty with a `<Title>` placeholder and Save is disabled until non-empty.
- The modal is a `<dialog>`/`showModal()` mounted in the world's shadow root; it promotes to the top layer and its `::backdrop` styles from the shadow-root sheet (verified in the gallery). The dialog specifies every control's own colours (`color-scheme: light`, explicit background/text/border) so none follow the browser or OS theme.
- The shelf is two bands: shipped styles in a fixed per-world top band whose positions never move, and the user's saved styles in a bottom band, all worlds intermixed in creation order (append-stable). Worlds mix freely below the seam because a style's world is carried by its emblem, not its position. This replaces the earlier per-world append, where saving a style reflowed the shipped buttons of later worlds.

## Deliberately underspecified, to refine during build

- The dialog's internal layout and exact look within the world style — refined by feel as the slice fills in.
- Specifying the cloud-worlds chrome explicitly rather than leaning on UA/OS-theme control defaults: the dialog now does (step 4), but `world_panels.css` (panels, buttons, inputs) still falls back to them. Worth a focused pass across the whole cloud-worlds domain, broader than this slice.

## Out of scope

- Style export/import between users ("Share a sky") — parked in `misc/future_ideas.md`.
- Watch time, earned topic-buttons, and world realms — visual-worlds slice 2.
- Localisation of the dialog and shelf strings — a later lift, with the rest of the hardcoded English.

## Progress

All seven steps are built and gated green (`tsc` / suite / build). This closes visual-worlds slice 1.

1. Store and cache — done. `src/storage/custom_style_store.ts` holds the per-call open/transact/close CRUD and the pure `mint_style_id` / `build_custom_style_record` seams; `src/thinking_visuals/custom_styles.ts` is the in-memory cache (`custom_styles_for_world`, `subscribe`, the Object-URL lifecycle, and `save_new` / `update` / `delete` / `load_for_user` driving the store). IndexedDB is at version 2 with the `custom_styles` store (`style_id` key, `by_user` index). Deviations from the design shape, all agreed: a `created_at` (ISO string) carries creation-order; `style_id` is a bare `crypto.randomUUID()`, consistent with every other id, rather than the illustrative `style_7f3a`; the image Blob is embedded and `origin` is implicit in the store, re-added in the cache view. Unit tests cover the pure seams; the IndexedDB plumbing is untested, matching the other stores.

2. Flora extraction — done. `src/thinking_visuals/visuals/meadow_flora.ts` now holds the colour helpers (`flower_palette`, `nudge_flower_color`, `hex_to_hsl`), `blade_colors` with its `quantize` (extracted too, so the emblem grass matches the meadow), the `Color_jitter` type, and the pure `draw_blade` / `draw_flower` with the growth scale and gradient cache passed in. The paint worker and `meadow.ts` import from it; the move was verbatim, so the meadow paints identically.

3. Thumbnail capture — done, gallery-verified, usable as-is with tuning ongoing. `src/thinking_visuals/thumbnail/thumbnail.ts` is the capture surface (painter registry, `paint_thumbnail`, `canvas_to_blob` at WebP 0.92, `thumbnail_size` 128, `world_has_thumbnail`); `thumbnail_scene.ts` is the shared sky, cloud layout, and meadow strip reusing the flora primitives; the two emblem painters live beside them. The cloud effects use Route 2 — the cloud draws through the worlds' own SVG filter kinds via `context.filter = url(#id)`, the filter elements configured per capture by `thumbnail_filters.ts` from a spec. All puffs of a cloud fill in one operation, so the filter merges (goo) and displaces (turbulence) the whole cloud rather than each circle.

   An intermediate params layer, `thumbnail_params.ts`, maps the scene Settings to the quantities the painters consume, with every scaling constant named in one block — the tuning home. Counts compress and clamp (`target_cloud_count` → a few scattered clouds, `field_tuft_count`, `flowers_count`); sizes scale from the style's own targets (`grass_height_scale`, `flowers_size_scale`, `scale_min/max`); `layer_opacity` is honoured; churn becomes a static per-puff jitter — its frozen deformation; the near/far fringe, leaf chance, and colour jitter are honoured; and the cloud filters scale with the cloud-size ratio — the clouds turbulence/goo track cloud size, the fractal filter takes `displacement_scale` + `noise_octaves` from the panel. Motion-only fields (speed, bob, drift, fades, lifespan) stay out by nature. The dev tuning preview is a floating panel at the gallery's bottom centre, above the overlay's z-index; the tuning loop is to change a setting in the scene panels (persists per style), re-select the style in the Thumbnails panel, and reroll. Verified in the gallery: every scene filter reads in the emblem, the four cloud modes are distinct, and the honoured settings visibly move the emblem.

4. The dialog, world-hosted — done, gallery-verified. `src/thinking_visuals/custom_style_dialog.ts` is `open_custom_style_dialog(options)`, resolving `{ action: "save"; name; image_blob } | { action: "delete" } | { action: "cancel" }` and persisting nothing (the caller does that in step 5). `src/styles/custom_style_dialog.css` is a world-domain sheet both cloud worlds now carry into their shadow roots. The emblem is painted on an off-screen document-level scratch canvas (so the capture path's `document.body` filters resolve) and shown in the preview via `drawImage`; Save captures that canvas to a Blob. Reroll re-seeds; the name field placeholders `<Title>` and gates Save until non-empty; edit mode pre-fills the name and offers a two-step Delete; ESC, Cancel, and a backdrop click all dismiss without writing; the modal stops its keydowns so the world's `M`/`C`/`E` do not fire behind it. The `<dialog>`/`showModal()` question is settled for `<dialog>`: it promotes to the top layer and its `::backdrop` styles from the shadow-root sheet, verified in the gallery — the plain-overlay fallback is not needed. The gallery carries a temporary hook (the "Custom style (dialog)" group) that opens the dialog against the mounted world and logs the outcome; it is removed when step 5 wires the real New/Update actions. A chrome fix landed with it: the dialog names every control's own background, text, and border (and `color-scheme: light`) so none fall back to the browser or OS theme.

5. The controller, the live binding, and the world wiring — done, verified in the gallery and in-app. `src/thinking_visuals/custom_style_controller.ts` holds `begin_save_new` / `begin_edit` (composing dialog + capture + cache and returning a `saved` / `updated` / `deleted` / `cancelled` outcome) and `resolve_custom_style_user_id` (`read_current_user_id()` with a fixed synthetic gallery id); `Style_context` and `Custom_style_outcome` live here and are imported by the worlds. `src/thinking_visuals/panels/world_panels.ts` gained an action `key` and initial `hidden`, plus `set_action_hidden(key, hidden)`. Both cloud worlds take a trailing `style_context` (mutable), register New (always) and Update (`panel: undefined`, hidden until user-origin) on the actions panel, and wire adopt-on-save / release-on-delete: New adopts the returned `style_id` and reveals Update, Delete releases the binding to shipped and hides it again. The step-4 gallery hook is removed; the real actions are the surface now.

6. The shelf and the boot load — done, verified in the gallery and in-app. `src/thinking_visuals/thinking_visual_shelf.ts` renders two bands: `shipped_clusters()` (renamed from `shelf_clusters`) builds the fixed top band of shipped styles clustered by world, and `user_style_buttons()` builds the bottom band from `all_custom_styles()` (a new cache reader — every saved style across all worlds in creation order). A custom button's `create()` mounts its world under `{ origin: "user", style_id }` with the stored settings cast on load, and its image is the cache's Object URL; a `min(100%, 32rem)` seam separates the bands and shows only when the user has styles. The shelf re-renders on cache change and drops its subscription once it leaves the document (the conversation page has no teardown hook, so the listener self-removes on the first notify after disconnect). The cache load runs through `load_custom_styles_for_current_user()` at three sites where the current user becomes known — app boot (`main.ts`), onboarding promotion (`name_step.ts`), and the user switcher (`users_page.ts`, which navigates in-SPA without a reload). `resolve_custom_style_user_id` moved out of the controller into `src/thinking_visuals/custom_style_user.ts` so the cache can call it without a cache→controller cycle. Deviation from the plan, agreed after the build: the shelf is a shipped/user two-band split rather than per-world custom appends — saving a style never reflows the shipped buttons (the per-world append did), and worlds mix in the user band because the emblem carries the world identity.

7. Emblems for the shipped styles — done, confirmed in-app. `shipped_buttons_for_world()` in `thinking_visual_shelf.ts` points each of the four cloud modes and Fractal's Natural at its own `${world_id}_${style_id}.avif` in `public/thinking_visuals/`, generated through the same capture path as the custom-style emblems (step 3) rather than a scene screengrab. The shared `Mode_placeholder` image now serves only the styleless worlds (`animated_typography`, `away`), matching the plan. This was the last thread of visual-worlds slice 1; the slice is closed.
