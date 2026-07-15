# Architecture Check — important decisions

Slice 2 is a determined build; the chosen approaches are in `Architecture_Check_results.md` (Plan). The calls made along the way, preserved here.

## Decided: the recording seam is a callback, not a hook inside the overlay

The design named `thinking_visual_overlay.ts` as the record point, but that overlay is shared with `dev/thinking_visuals_gallery.ts` — recording inside it would log dev tinkering into the user's watch log. Decided: the overlay fires a single optional `on_visual_watched({ world_id, shown_at, disposed_at })` at dispose, formed from the shown moment it captures at `activate` and the dispose moment at `tear_down_visual`; `conversation_page.ts` wires it, the dev gallery leaves it unset. The overlay stays a context-free primitive with no storage or current-user knowledge, and `world_id` is the honest field added to `Thinking_visual` (not the composite `world_id/style_id` button id).

## Decided: the one evaluation group is the three cloud worlds

`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`, summed against one threshold, unlocking one earned topic-button. `animated_typography` and `away` are recorded but belong to no group.

## Decided: the threshold is a user-tuned const, one minute for now

A single easily-editable const in the evaluation-group definitions module, in milliseconds to match the log's `Date.now()` durations. Set to `60_000` (one minute) for testing; the user fine-tunes it directly, so nothing else should depend on or derive it.
