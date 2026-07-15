# Architecture Check — important decisions

Slice 2 is mostly a determined build. The design docs and the existing seams — the registry-parameterised `read_realm`, the `custom_styles.ts` cache pattern, the intent lookup — fix nearly every choice; those settled calls and their obvious answers live in `Architecture_Check_results.md` (Plan). What genuinely remains open:

## The recording seam — do not bury it in the overlay

The design names `thinking_visual_overlay.ts` as the record-on-show/dispose seam. But that overlay is shared: `dev/thinking_visuals_gallery.ts` drives the same `activate` / `tear_down_visual`. A record hook hardcoded in the overlay would log dev-gallery scene-viewing into the current user's watch log — enough tinkering could cross a threshold on its own. So the real call is placement, not mechanism:

- Inject the hook through the overlay config (an `on_shown(world_id)` / `on_disposed(world_id)` pair, or a single record callback), wired only by `conversation_page.ts`; the gallery passes nothing, and the overlay stays a context-free primitive.
- Rejected: hardcoding persistence and current-user reads inside the shared overlay — it couples a UI primitive to storage and pollutes the log from dev.

The consequence is minor pre-alpha, but the seam is worth placing deliberately, because everything downstream keys on a clean log.

## Thresholds and group membership — a by-feel call, yours to make

The one group today is the three cloud worlds summed against one threshold; `animated_typography` and `away` are recorded but ungrouped. Both the threshold and which worlds share a group are picked by feel (the design doc's own framing) and only judgeable once watch time is observable in-app. Not a blocker: the evaluation-group definitions module holds them as constants — decide the numbers when you can watch the thing.
