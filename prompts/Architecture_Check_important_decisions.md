# Architecture Check — important decisions

Slice 2 is a determined build; the chosen approaches are in `Architecture_Check_results.md` (Plan). The calls made along the way, preserved here.

## Decided: the recording seam is a callback, not a hook inside the overlay

The design named `thinking_visual_overlay.ts` as the record point, but that overlay is shared with `dev/thinking_visuals_gallery.ts` — recording inside it would fold dev tinkering into the user's accumulated watch time. Decided: the overlay fires a single optional `on_visual_watched({ world_id, shown_at, disposed_at })` at dispose, formed from the shown moment it captures at `activate` and the dispose moment at `tear_down_visual`; `conversation_page.ts` wires it, the dev gallery leaves it unset. The overlay stays a context-free primitive with no storage or current-user knowledge, and `world_id` is the honest field added to `Thinking_visual` (not the composite `world_id/style_id` button id).

## Decided: accumulate per-world totals, no log and no store

We keep one running total of watched milliseconds per world, per user, in localStorage — a field on the user record, beside `expert_world_ids`. On dispose the recording callback's `disposed_at − shown_at` is added to that world's total; that add is the only write. No append-only log, no IndexedDB store, no in-memory cache — the data is a handful of integers. The topics page sums the evaluation group's per-world totals on each load and compares to the threshold; totals only grow, so "earned forever" falls out of the sum with no separate flag.

## Decided: the one evaluation group is the three cloud worlds

`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`, summed against one threshold, unlocking one earned topic-button. `animated_typography` and `away` are recorded but belong to no group.

## Decided: the threshold is a user-tuned const, one minute for now

A single easily-editable const in the evaluation-group definitions module, in milliseconds to match the `Date.now()` durations. Set to `60_000` (one minute) for testing; the user fine-tunes it directly, so nothing else should depend on or derive it.
