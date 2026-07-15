# Watch time, earned topics, and world realms — Slice 2 build plan

The build plan for visual-worlds Slice 2. The user-facing design (the watch-time model, evaluation groups, the world-realm concept) is in `thinking_visuals.md`; this doc is the data model and control flow, in the shape of `custom_styles_plan.md`. The seam decisions behind every choice here were made in the architecture check: `prompts/Architecture_Check_results.md` and `prompts/Architecture_Check_important_decisions.md`.

Status: design, not built.

## Recording

`Thinking_visual` gains a `world_id` field — the honest world identity, distinct from a shelf button's composite `id` (`world_id/style_id`), set at the catalog and both shelf builders (`shipped_buttons_for_world`, `custom_style_button`). `thinking_visual_overlay.ts` gains one optional config callback, `on_visual_watched({ world_id, shown_at, disposed_at })`, fired once from `tear_down_visual` using the shown moment captured at `activate`. `conversation_page.ts` wires it to the recorder; the dev gallery leaves it unset, so its scene-viewing never enters the log.

## The log and the store

A new `watch_log` IndexedDB store (version bump — free pre-alpha), keyed by an autoincrementing id with a `by_user` index, one row per watched visualization: `{ user_id, world_id, shown_at, disposed_at }`. Over it, an in-memory cache mirroring `custom_styles.ts`: loaded at boot / user-switch, read synchronously, appended to on each `on_visual_watched`.

## Evaluation

An evaluation-group definitions module holds the groups as pure constants — today one group, `{ world_ids: ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"], threshold_milliseconds: 60_000, intent_id: ... }` — the threshold a single easily-editable const, `60_000` (one minute) for testing, tuned directly by the user afterwards. A pure, unit-tested `evaluate(log, group)` sums the group's rows and compares to the threshold, mirroring `select_world_styles` as the tested pure seam. `topic_start_page.ts` calls it on every render (not cached — the log is small).

## The earned button and the intent split

`available_intents` currently serves two roles: the four rendered start-page buttons and the full known-intent lookup (`find_intent_by_id`, used to resume a stored topic). Slice 2 splits them: a new intent id joins the known set but not the four-button render list. `topic_start_page.ts` renders it as a fifth button only once its group evaluates true; clicking it starts a topic session like any other intent.

## World realms

World-realm manuals live in `otis/realms/worlds/*.realm.md`, gathered by their own glob — never swept into the base `otis/realms/*.realm.md` registry. `build_realm_tool_bundle(registry)` factory replaces the current module-level construction, used both for the existing base bundle and for a union bundle (`base + world`) built for the earned intent only. `execute_pending_turn` branches: the union bundle when the intent is the earned one, the base bundle otherwise — the first place tool composition depends on intent.

## Build order

Three increments, each landing green (`tsc` / suite / build):

- **A — watch-time foundation.** `world_id` on `Thinking_visual`; the overlay callback; the `watch_log` store and cache. No visible UI change.
- **B — evaluation and the earned button.** The group-definitions module, `evaluate`, the intent split, the fifth button and its label strings (en/de).
- **C — world realms.** The manuals, the separate registry, the union-bundle branch. Persona-judged in-app, not by tests.
