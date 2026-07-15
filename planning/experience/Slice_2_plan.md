# Visual worlds, slice 2 — the build plan

Slice 2 turns watch time into a conversation. The app quietly accumulates how long each world is watched; once the cloud worlds cross a threshold, a new topic-button appears on the topics page; clicking it opens a conversation that can pull the world's own realm — Otis's manual for the visual. Slice 1 (worlds, the shelf, custom styles, the meadow) is built; this slice adds the watch-time foundation, the earned button, and the world realms, and touches no persona machinery beyond one new intent.

This is the single source for the slice. The decisions below are settled. The build runs as one preparation pass of simple, no-design adjustments, then a small number of further steps — each planned in its own pass before it is implemented.

## Where it lands — the seams

- **Visual lifecycle** — `thinking_visual_overlay.ts`: `activate(visual)` mounts and starts a scene; `tear_down_visual()` disposes it, reached from `deactivate()` and from the next `activate()`. This is the recording seam.
- **Visual identity** — `Thinking_visual` carries `id`, `hint_icon`, `accessible_name`, `create`. The catalog (`thinking_visual_catalog.ts`) uses bare world ids, but the shelf (`thinking_visual_shelf.ts`) wraps every styled world in a synthetic visual whose `id` is the composite `world_id/style_id`; only the styleless worlds (`animated_typography`, `away`) reach `activate()` with a bare world id.
- **Topic start** — `topic_start_page.ts` renders synchronously, one button per `available_intents` entry (`otis_prose_layers.ts`). `available_intents` doubles as the render list and, via `find_intent_by_id`, the known-intent lookup that `conversation_page.ts` uses to resume a stored topic.
- **Turn assembly** — `prompt_box.ts::execute_pending_turn` composes a fixed bundle set (`notebook`, `person_information`, `realm`), independent of intent; intent affects only `prose_layers.intent`. `meet_otis_step.ts` shows the pattern for a turn-local bundle added to the compose list.
- **Realms** — `realm_tools.ts` builds one module-level `realm_tool_bundle` from a flat, non-recursive glob of `otis/realms/*.realm.md`. `build_read_realm_tool` / `evaluate_read_realm` already take a registry parameter; `compose_tool_bundles` throws if two bundles define a tool of the same name.
- **Storage** — localStorage holds small synchronous per-user state (`user_store`, `session_state_store`); IndexedDB holds the heavy per-user data. Watch-time totals are a handful of integers, so they ride the user record in localStorage — read synchronously on the topics page.

## The decisions (settled)

### Dynamic topics — a `should_appear` predicate per candidate button

The topics page renders the four static intent buttons, then walks a `dynamic_topics` registry and shows each entry whose `should_appear()` returns true:

```ts
interface Dynamic_topic {
  intent: Available_intent;
  should_appear: () => boolean;
}
```

The page's contract is generic — show or don't-show — so watch totals, the evaluation group, and the threshold comparison all hide inside the entry's `should_appear`, never on the page. The clouds achievement is simply the one dynamic topic today. Future unlocks (a music topic, say) drop in as new entries with their own predicates, no page change.

### The recording seam — a callback, not a hook in the overlay

The overlay is shared with `dev/thinking_visuals_gallery.ts`, so recording inside it would fold dev tinkering into the user's watch time. Instead the overlay fires a single optional `on_visual_watched({ world_id, shown_at, disposed_at })` at dispose — formed from the shown moment captured at `activate` and the dispose moment at `tear_down_visual`. `conversation_page.ts` wires it; the dev gallery leaves it unset. The overlay stays a context-free primitive with no storage or current-user knowledge, and `world_id` is the honest field added to `Thinking_visual`, not the composite button id.

### Per-world totals — no log, no store

One running total of watched milliseconds per world, per user, on the user record in localStorage (beside `expert_world_ids`). On dispose the callback's `disposed_at − shown_at` is added to that world's total; that add is the only write. No append-only log, no IndexedDB store, no in-memory cache. Totals only grow, so "earned forever" falls out of a monotonic sum with no separate flag; the topics page reads it synchronously.

### Interrupted intervals are discarded

Watch time is added only on dispose, so an interval cut short by a page reload or tab close is simply dropped — the add never fires. Decided, not deferred: capturing such edge cases is not worth the effort, and the loss is negligible against the accumulating totals.

### The clouds group and its threshold — inlined, not a registry

The clouds `should_appear` sums the three cloud worlds' totals — `clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL` — against a threshold, both as plain consts sitting next to `should_appear` in `dynamic_topics.ts`. No separate evaluation-group module: this is expected to be the only group ever, and a registry for one entry is premature. `animated_typography` and `away` are recorded but belong to no group. The threshold is in milliseconds to match the `Date.now()` durations, set to `60_000` (one minute) for testing and fine-tuned directly by the user; nothing else depends on or derives it.

### World realms — a union registry, branched by intent

Realms stay tool-only, pulled through `read_realm`. World-realm files live in their own glob subfolder (`otis/realms/worlds/`), never swept into the base registry. A `build_realm_tool_bundle(registry)` factory generalizes the module-level singleton; the intent's turn composes `read_realm` over the `base + world` union registry, so Otis keeps its behavioural stances and can also pull a world's manual through the one tool. Regular conversations and meet-Otis never see the world realms.

A realm here is Otis's user manual for the visual, in agent-friendly form — not yet written: the clouds worlds' settings are still being fine-tuned (some sliders will be removed), and the manual should describe the settled controls, not ones about to disappear.

The on-demand-loading shape echoes a Claude Skill (short description always in view, full body loaded only when needed), deliberately — but the two diverge enough beyond that shape that reusing the name would mislead rather than clarify, so "realm" stays its own term.

**Open again, revisit at Step 2:** this decision originally assumed one shared, generic intent reused across every future world realm. Step 1 named the concrete intent `clouds_in_the_sky` instead, since only one world-realm topic exists — see the intent-model note below. Whether a second world-realm topic (if one ever ships) reuses this same intent or gets its own is undecided; the branching-by-intent mechanism above still needs a real answer once that question has a real second case to design against.

### The intent model — split known from rendered

`available_intents` currently is both the four rendered buttons and the known-intent lookup. Slice 2 splits them: the four stay the static button list; the `clouds_in_the_sky` intent joins the full known-intent set (resumable via `find_intent_by_id`) but is not a static button — it reaches the page only as a dynamic topic. Named for the one concrete topic that exists today, not a generic "world realm" concept — see the open question above. `execute_pending_turn` branches the realm bundle by intent: `clouds_in_the_sky` gets the union registry, every other intent the base.

## Build order

### Preparation — the simple adjustments (do first; no visible change)

Mechanical and fully specified; no further design needed. After this pass, watch time accumulates silently and nothing visible has changed.

1. **`world_id` on `Thinking_visual`** — add the field and populate it at every construction site: the catalog, and the shelf's `style_button` / `custom_style_button` / styleless default. The composite `id` stays the button identity; `world_id` is the honest world.
2. **The recording callback** — add `on_visual_watched?({ world_id, shown_at, disposed_at })` to the overlay config; capture the shown moment at `activate`, fire once at `tear_down_visual` when something was watched. `conversation_page.ts` wires it; the dev gallery leaves it unset.
3. **Watch-time totals** — a `watch_time_by_world` map (world id → accumulated milliseconds) on `Stored_user`, with a read helper and an add helper; wire the callback's `disposed_at − shown_at` into the add. Cover the add as a pure, unit-tested seam (the group-sum turned out to belong to Step 1's `should_appear`, inlined there rather than factored out here).

### Then, each planned before it is implemented

**Step 1 — Dynamic topics and the clouds button.** Built. The `dynamic_topics` registry (a general seam in `src/otis/`, not a thinking-visuals or watch-time module, even though its one entry today happens to read watch time); the clouds `should_appear` (sums the three cloud worlds' totals against an inlined threshold const, no separate group module); `topic_start_page` rendering the dynamic buttons after the four static ones; the `clouds_in_the_sky` intent — named for the concrete topic, not a generic "world realm" (see the intent-model note above) — registered as known-but-not-static and resumable via `find_intent_by_id` (its `otis/intents/clouds_in_the_sky.intent.md` is a stub — `TBD` — until Step 2 wires the tool the real prose depends on); the localized button label, Otis-voiced and deliberately ambiguous between the real thing and the visual (English: "What about those clouds in the sky?"; Deutsch: "Was hat es mit den Wolken im Himmel auf sich?").

**Step 2 — World realms.** The world-realm files in `otis/realms/worlds/` with their own glob; `build_realm_tool_bundle(registry)` generalizing the singleton; the union registry composed only on the `clouds_in_the_sky` intent's turn, branched inside `execute_pending_turn`; the intent prose directing Otis (first find out which is meant — the real thing or the visual — and read that world's realm before going further); the manual itself — Otis's user manual for the clouds visual, agent-facing and untranslated — blocked until the cloud worlds' settings are done being fine-tuned (some sliders will be removed; the manual should describe the settled controls). Plan the details when reached.

**Step 3 — Documentation and test reconciliation.** Rewrite the watch-time section of `thinking_visuals.md` to the per-world-totals model (it still describes an append-only log); fix `data_and_storage.md` (IndexedDB is v2 with the `custom_styles` store and `by_user` index, `Stored_user` has `expert_world_ids`, and now the `watch_time_by_world` map). Restore green and re-assert the intended behaviour.

## Deferred, forward-looking

- The standing M4 boundary items — the first/second-person sweep and the M4→M5 architecture-check — stay open and are unaffected by this slice.
- M5 — Music & Soundscapes stays reordered behind the whole slice; its first unlock would drop into `dynamic_topics` as a second entry.
- Migration is a non-concern (pre-alpha, tabula rasa).
