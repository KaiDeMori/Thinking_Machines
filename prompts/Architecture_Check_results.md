# Architecture Check — results

What was done, briefly. Scope: the Slice 1 → Slice 2 boundary — the seams Slice 2 (watch time, earned topic-buttons, world realms) will land on. Observation was deterministic (file structure + reference tracing); no agents were spawned.

## Observe — the seams Slice 2 touches

- **Visual lifecycle.** `thinking_visual_overlay.ts` owns the show/dispose lifecycle: `activate(visual)` mounts and starts a scene; `tear_down_visual()` (from `deactivate()` and from the next `activate()`) disposes it. This is the recording seam the design names. The overlay knows only `visual.id`.
- **Visual identity.** `Thinking_visual` carries `id`, `hint_icon`, `accessible_name`, `create`. The catalog (`thinking_visual_catalog.ts`) uses bare world ids. But the shelf (`thinking_visual_shelf.ts`) wraps every *styled* world in a synthetic visual whose `id` is the composite `world_id/style_id`; only the styleless worlds (`animated_typography`, `away`) reach `activate()` with a bare world id.
- **Topic start.** `topic_start_page.ts` renders synchronously and builds one button per entry of `available_intents` (`otis_prose_layers.ts`). `available_intents` is both the render list and, via `find_intent_by_id`, the known-intent lookup used by `conversation_page.ts` to resume a stored topic.
- **Turn assembly.** `prompt_box.ts::execute_pending_turn` composes a fixed three-bundle set (`notebook`, `person_information`, `realm`) regardless of intent; intent affects only `prose_layers.intent`. `meet_otis_step.ts` shows the pattern for a turn-local bundle (`end_meeting_bundle` built inline and added to the compose list).
- **Realms.** `realm_tools.ts` builds one module-level `realm_tool_bundle` from a flat, non-recursive glob of `otis/realms/*.realm.md`. `build_read_realm_tool` / `evaluate_read_realm` already take a registry parameter, so the tool is registry-parameterisable; the singletons are just wired to the base registry. `compose_tool_bundles` throws if two bundles define a tool of the same name.
- **Storage.** localStorage holds small synchronous per-user state (`user_store`, `session_state_store`). IndexedDB (v2) holds the heavy per-user data; `custom_styles.ts` is the blessed pattern — an IndexedDB store fronted by a boot-loaded in-memory cache read synchronously and re-projected on change.

## Judge — health

Healthy. Coupling/cohesion, dependency direction (pages → otis/storage/thinking_visuals, no cycles seen), and naming are consistent; the realm and tool-bundle seams were built parameterisable and absorb Slice 2 without structural upheaval. No production dead code found in the touched area (`clouds_in_the_sky_enhanced.ts` is lab-only by design; `hide_reveal` is used by the dev gallery). Slice 2's watch-time / earned / world-realm surfaces are entirely greenfield.

Drift found:

- **Code ahead of doc.** `platform/data_and_storage.md` still says IndexedDB "version 1" and lists four stores; the code is v2 with the `custom_styles` store and `by_user` index, and `Stored_user` has gained `expert_world_ids`. Doc drifted, not code — fold the fix into the Slice 2 doc pass.
- **Doc ahead of code (a real seam mismatch).** `thinking_visuals.md` assumes the recorded `world_id` *is* `Thinking_visual.id`. It is not, for styled worlds — the shelf's composite id reaches the overlay. This is decision 1.

## Plan — prepare for Slice 2

The shape is largely determined; the choices that looked like forks have obvious answers, recorded here as the chosen approach: give `Thinking_visual` a `world_id` so the recorder keys on the world, not the composite button id; record through a single optional `on_visual_watched` callback on the overlay config, fired once at dispose with the finished `{ world_id, shown_at, disposed_at }` row — wired only by `conversation_page.ts`, left unset by the dev gallery so its scene-viewing never counts; accumulate a per-world total watch time in per-user localStorage (a field on the user record, beside `expert_world_ids`) — no log, no store, no cache — that the evaluator sums synchronously; put world realms in their own glob subfolder and compose the earned turn's `read_realm` over a `base + world` union registry via a `build_realm_tool_bundle(registry)` factory; render candidate buttons through a `dynamic_topics` registry — each entry a `{ intent, should_appear: () => boolean }` the topics page shows when its predicate returns true, so watch time and the threshold live inside the predicate, not on the page; and treat the known-intent set as the four static buttons plus each dynamic topic's intent (resumable via `find_intent_by_id`), branching the realm bundle by intent inside `execute_pending_turn`.

The one evaluation group today is the three cloud worlds — `clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL` — which the clouds dynamic topic's `should_appear` sums against one threshold; `animated_typography` and `away` are recorded but belong to no group. That threshold is a single easily-editable const (milliseconds, to match the `Date.now()` durations), set to one minute (`60_000`) for testing and fine-tuned directly by the user (`Architecture_Check_important_decisions.md`).

Infrastructure worth preparing: the `dynamic_topics` registry, and the clouds entry's `should_appear` backed by pure, unit-tested pieces — the group's world-id set and threshold as constants, and a pure sum-and-compare over the per-world totals — mirroring how `custom_styles.ts::select_world_styles` is the tested pure seam.

Deferred, not dropped: the standing M4 boundary items (first/second-person sweep; the M4→M5 architecture-check); the watched milliseconds of an in-progress interval lost on hard reload / tab close (the dispose that would add them may not fire), acceptable pre-alpha; the doc-drift fixes — including `thinking_visuals.md`, which still specifies an append-only watch log rather than the decided per-world totals — ride the Slice 2 documentation pass. Migration is a non-concern (pre-alpha, tabula rasa).
