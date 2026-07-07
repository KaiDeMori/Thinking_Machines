# Custom styles — build plan

The build plan for the custom-styles step that closes visual-worlds slice 1: Save mints a per-user style (naming dialog + scene image capture), the shelf picks up user styles, and rename/delete exist for user-owned styles. Standalone for now; folds into `cloud_worlds_consolidation.md` once the design settles.

Design source: `thinking_visuals.md` (Custom styles, The shelf) and `visuals_nomenclature.md`. This doc records the architecture and the sequenced build; the code is ground truth where they disagree.

## Principles carried in

- The thumbnail is a hand-authored emblem of a style, not a screengrab of the live scene. The live clouds are DOM/CSS (`clouds_in_the_sky`) and SVG (`fractal_clouds`), not canvas, so there is nothing to grab; the emblem is a separate offline canvas driven only by Settings, tuned per world, starting simple.
- A Style is `World + Settings, named`. Identity is a generated `style_id`, never the user's name; names may collide, ids do not.
- Cleanest over fastest. Custom styles and their images load fully at startup; the only runtime mutations are add / update / delete, always one style at a time, never a mass operation.
- The store, the dialog, and the capture are app-level machinery shared by both cloud worlds; the per-world specifics (the emblem painter, the settings shape) stay owned by the world.

## Architecture at a glance

Data flow for Save: the world's New action reads the live authored settings and calls the custom-style controller; the controller opens the dialog; the dialog paints the emblem live from the settings and a seed and lets the user reroll and name; on commit the controller mints a `style_id`, turns the preview into a Blob, writes one record to the per-user IndexedDB store, and updates the in-memory cache; the cache notifies the shelf, which re-renders its custom clusters. Update follows the same path against an existing `style_id`; Delete removes the record and the cache entry.

New modules:

- `src/storage/custom_style_store.ts` — the IndexedDB CRUD for `Stored_custom_style`, plus pure helpers (`mint_style_id`, record building) that are the unit-tested surface. Follows the existing store pattern (open, transact, close per call).
- `src/thinking_visuals/custom_styles.ts` — the in-memory cache: loads a user's styles at startup, owns the image Object URLs, exposes synchronous readers (`custom_styles_for_world`) and a subscribe/notify seam, and drives the store writes on add / update / delete.
- `src/thinking_visuals/visuals/meadow_flora.ts` — the flora primitives extracted for reuse: the flower palette and colour helpers (`hex_to_hsl`, `nudge_flower_color`) and the two draw functions (`draw_blade`, `draw_flower`) made pure. Imported by the paint worker, by `meadow.ts` for its colour construction, and by the thumbnail painters.
- `src/thinking_visuals/thumbnail/thumbnail.ts` — the capture surface: the per-world emblem-painter registry keyed by `world_id`, `paint_thumbnail(canvas, world_id, settings, seed)`, `canvas_to_blob(canvas)`, and the `thumbnail_size` constant (128).
- `src/thinking_visuals/thumbnail/clouds_in_the_sky_thumbnail.ts` and `fractal_clouds_thumbnail.ts` — the two emblem painters (a puff-cluster silhouette and a soft displaced blob over a meadow strip).
- `src/thinking_visuals/custom_style_dialog.ts` + `src/styles/custom_style_dialog.css` — the create/edit/delete modal: preview canvas, reroll, name field, Save/Cancel, and Delete in edit mode.
- `src/thinking_visuals/custom_style_controller.ts` — `begin_save_new(world_id, settings)` and `begin_edit(style_id, world_id, settings)`; ties dialog, capture, store, and cache together.

Modified modules:

- `src/storage/indexed_db.ts` — bump `database_version` to 2, add `custom_styles_store_name` keyed by `style_id` with a `by_user` index, create it in `onupgradeneeded`.
- `src/thinking_visuals/visuals/meadow_paint_worker.ts` and `meadow.ts` — import the extracted flora primitives instead of holding them.
- `src/thinking_visuals/visuals/clouds_in_the_sky.ts` and `fractal_clouds.ts` — accept an optional `style_context` and add the New (always) and Update (user-origin only) actions to the panels.
- `src/thinking_visuals/thinking_visual_shelf.ts` — append the cache's custom styles per world after the shipped ones, wire the custom button's `create()` with its `style_context`, and re-render on cache change.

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

The world factories gain it as a trailing optional argument after `seed`, defaulting to `{ origin: "shipped" }`. New is offered unconditionally; Update only when `origin === "user"`, targeting that `style_id`.

## Build order

Each step ends at a green gate (`tsc` / suite / build) and, where it has a runtime surface, a gallery or in-app check. Steps are sequenced so a working scene is never broken for long. Steps 1–3 are built and the emblems already honour the panel settings; steps 4–7 remain (see Progress, below).

1. The store and the cache, headless. Add the object store and version bump; write `custom_style_store.ts` and `custom_styles.ts` with the subscribe seam and Object-URL lifecycle. No UI yet. Verify: unit tests for the pure helpers (id minting, record building, the world-grouping and creation-order of `custom_styles_for_world`) by seeding the cache directly; `tsc`/suite/build green.

2. The flora extraction. Move the colour helpers and the two draw functions into `meadow_flora.ts`, parameterising the growth scales and the gradient cache; repoint the worker and `meadow.ts`. This touches the verified, performance-sensitive paint path, so it stands alone. Verify: the meadow paints identically in the gallery and the probe page; suite/build green.

3. The thumbnail capture. The registry and `paint_thumbnail` / `canvas_to_blob`, then the two emblem painters, starting simple — a recognizable cloud silhouette per world over a few flowers and tufts, honouring the settings that read at a glance (flora look colours, cloud count/size feel, and the coarse cloud character). Verify: a throwaway gallery button that paints an emblem into a visible canvas and rerolls, eyeballed for both worlds; iterate the hyper-parameters here.

4. The dialog. The `<dialog>` at document level with the live preview, reroll, name field, and Save/Cancel; Delete appears in edit mode. It is world-agnostic, taking `world_id`, mode, initial name, and settings, and returning name-plus-Blob on commit. Verify: opened from a temporary gallery hook, create and edit both round-trip; ESC and Cancel dismiss without writing.

5. The controller and the world wiring. `custom_style_controller` composes dialog + capture + store + cache. Add `style_context` to both world factories and the New/Update actions to their panels (actions panel, top-centre, via `panel: undefined`). Verify in the gallery: New opens the dialog, saving writes a record and the cache gains it; the actions panel shows New (and Update is absent for shipped styles, as expected there).

6. The shelf. `shelf_clusters()` appends the cache's custom styles per world in creation order; the custom button's `create()` passes `{ origin: "user", style_id }` and its image comes from the cache's Object URL; the shelf subscribes and re-renders on change. Kick off the cache load for the current user at app boot. Verify in-app end to end: author a style, Save, watch the button appear on the waiting-screen shelf, select it, confirm the world mounts with Update available, Update it, then Delete it and watch the button leave.

7. The real per-style shelf images for the shipped styles. With capture in hand, replace the shared `Mode_placeholder` with per-style emblems (or captures) for the shipped modes and Natural. This is the last thread of the slice; it can trail the rest.

## Decisions locked

- Per-style store keying (`style_id` key, `by_user` index); the image Blob embedded in the record; `image_key` dropped from the design shape.
- The IndexedDB version bump to 2 happens now; no migration, per the tabula-rasa rule.
- One dialog does create, edit (rename + re-capture), and delete; Delete lives there rather than on the shelf for v1.
- The thumbnail is a per-world emblem painter driven by Settings and a rerollable seed, sharing the meadow's flora primitives; recognition over fidelity.
- The emblem honours settings through an intermediate params layer (`thumbnail_params.ts`): a per-world Settings→thumbnail mapping with every scaling constant in one tunable block. Counts compress-and-clamp, sizes/opacity/filters scale to emblem size, churn shows as a static deformation, and the cloud effects reuse the worlds' SVG filters via `context.filter` (`thumbnail_filters.ts`, configured per capture); motion-only fields stay out.
- Identity threads as `Style_context` on the world factory; the world owns its New/Update actions and calls the controller directly (matching how the panels already call the user store directly).

## Deliberately underspecified, to refine during build

- The dialog's visual design and where its styling sits relative to the app's element design system (it is app-chrome at document level, outside any world shadow root).
- Whether the shelf later grows a per-button delete affordance; held out of v1.
- The controller's behaviour when no current user exists (the dev gallery); make Save a no-op or gate the action there, decided in step 5.
- Rename ergonomics (the name field in edit mode is the rename; no separate rename surface planned).

## Out of scope

- Style export/import between users ("Share a sky") — parked in `misc/future_ideas.md`.
- Watch time, earned topic-buttons, and world realms — visual-worlds slice 2.
- Localisation of the dialog and shelf strings — a later lift, with the rest of the hardcoded English.

## Progress

Steps 1–3 are built and gated green (`tsc` / suite / build); steps 4–7 remain.

1. Store and cache — done. `src/storage/custom_style_store.ts` holds the per-call open/transact/close CRUD and the pure `mint_style_id` / `build_custom_style_record` seams; `src/thinking_visuals/custom_styles.ts` is the in-memory cache (`custom_styles_for_world`, `subscribe`, the Object-URL lifecycle, and `save_new` / `update` / `delete` / `load_for_user` driving the store). IndexedDB is at version 2 with the `custom_styles` store (`style_id` key, `by_user` index). Deviations from the design shape, all agreed: a `created_at` (ISO string) carries creation-order; `style_id` is a bare `crypto.randomUUID()`, consistent with every other id, rather than the illustrative `style_7f3a`; the image Blob is embedded and `origin` is implicit in the store, re-added in the cache view. Unit tests cover the pure seams; the IndexedDB plumbing is untested, matching the other stores.

2. Flora extraction — done. `src/thinking_visuals/visuals/meadow_flora.ts` now holds the colour helpers (`flower_palette`, `nudge_flower_color`, `hex_to_hsl`), `blade_colors` with its `quantize` (extracted too, so the emblem grass matches the meadow), the `Color_jitter` type, and the pure `draw_blade` / `draw_flower` with the growth scale and gradient cache passed in. The paint worker and `meadow.ts` import from it; the move was verbatim, so the meadow paints identically.

3. Thumbnail capture — done, gallery-verified, usable as-is with tuning ongoing. `src/thinking_visuals/thumbnail/thumbnail.ts` is the capture surface (painter registry, `paint_thumbnail`, `canvas_to_blob` at WebP 0.92, `thumbnail_size` 128, `world_has_thumbnail`); `thumbnail_scene.ts` is the shared sky, cloud layout, and meadow strip reusing the flora primitives; the two emblem painters live beside them. The cloud effects use Route 2 — the cloud draws through the worlds' own SVG filter kinds via `context.filter = url(#id)`, the filter elements configured per capture by `thumbnail_filters.ts` from a spec. All puffs of a cloud fill in one operation, so the filter merges (goo) and displaces (turbulence) the whole cloud rather than each circle.

   An intermediate params layer, `thumbnail_params.ts`, maps the scene Settings to the quantities the painters consume, with every scaling constant named in one block — the tuning home. Counts compress and clamp (`target_cloud_count` → a few scattered clouds, `field_tuft_count`, `flowers_count`); sizes scale from the style's own targets (`grass_height_scale`, `flowers_size_scale`, `scale_min/max`); `layer_opacity` is honoured; churn becomes a static per-puff jitter — its frozen deformation; the near/far fringe, leaf chance, and colour jitter are honoured; and the cloud filters scale with the cloud-size ratio — the clouds turbulence/goo track cloud size, the fractal filter takes `displacement_scale` + `noise_octaves` from the panel. Motion-only fields (speed, bob, drift, fades, lifespan) stay out by nature. The dev tuning preview is a floating panel at the gallery's bottom centre, above the overlay's z-index; the tuning loop is to change a setting in the scene panels (persists per style), re-select the style in the Thumbnails panel, and reroll. Verified in the gallery: every scene filter reads in the emblem, the four cloud modes are distinct, and the honoured settings visibly move the emblem.
