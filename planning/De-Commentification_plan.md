# De-Commentification plan

The recurring pass over source-code comments: delete what shouldn't exist, reflow what's hard-wrapped, rewrite what's worth keeping but poorly stated. Trigger doc: `prompts/De-Commentification_Time.md`. Rule sources: the user's global `better_comments`, `loose_snake_case_general` instruction files, and this repo's `CLAUDE.md` ("never hard-wrap prose").

## Resuming in a new session

This is a multi-session pass.
Make sure to update the file accordingly when you are done.

## Per-file process

For every comment found clasify first:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Rename** — the name (method, property, etc.) is bad. This is a code change and not part of this task. Resolution: Remove the bad comment and replace with `// RENAME_NEEDED`. Reason: We do a targeted sparate session to find better names (which is really hard btw and therefore out-of-scope here).
- **Keep** — already compliant, leave it.

**reflow** (only removing the line-breaks) only makes sense for "Keep" cas

## Comments — the checklist

* Say why/how. Never what.
* No dates, no versions, no history ("previously", "used to").
* No project/feature names unless truly needed.
* No concrete values unless truly needed to understand the code.
* Delete anything that just restates the code, or a doc block that just * restates the function name.
* Prefer a longer name over a comment at all.

## The golden question
  
  What would a code change do to this comment? If a comment repeats a value, a name, or a fact that's already sitting right there in the code, a code change can make the comment silently wrong — nobody's forced to update prose when they update logic. That's the test for "is this concrete/value/fact actually necessary," not just "is it duplication."

## Line-breaks (in comments)

* Never mechanically hard-wrap.
* Never strip an intentional break.
* Let the editor soft-wrap.

## Scope

In scope: `//`, `/* */`, and JSDoc-style comments across `src/` and `tests/`.

Out of scope:
- `external_libs/dual-range-input/` — vendored third-party source, not ours to restyle.
- `otis/` at the repo root (`otis/Otis.md`, `otis/realms/`, `otis/intents/`) — persona prose, a different writing register entirely (see `prompts/Otis_and_registers.md`). This also covers every `*.realm.md` and `*.intent.md` file, which this session's instructions forbid reading outright.
- All markdown under `planning/`, `prompts/`, `Status.md` — prose docs, not code comments; same "never hard-wrap" rule applies to them but that's a separate concern from this pass.
- `scripts/`, `evals/`, `anthropic_experiments/` — no matching source-comment content found there.

`src/otis/` is code, not persona — it stays in the plain, precise engineering register. Watch for comments that have drifted into Otis's voice; that's a bug per `prompts/Otis_and_registers.md`, not a style nit.

## The areas

Split for manageable review, not by any hard rule — reorder, merge, or skip around freely; the sub-chapters below are not sequenced.

Rough comment-line counts were gathered with a blunt grep (catches false positives like SVG `xmlns` URLs and identifiers containing `previously`) — real counts surface per-file during the actual pass, these are just for sizing the areas against each other.

### `src/thinking_visuals/visuals/` — done

15 files: `animated_typography`, `away`, `capped_frame_loop`, `clouds_in_the_sky`, `clouds_in_the_sky_enhanced`, `fractal_cloud_gl_renderer`, `fractal_cloud_population_engine`, `fractal_clouds`, `fractal_clouds_WebGL`, `meadow`, `meadow_flora`, `meadow_paint_protocol`, `meadow_paint_worker`, `seeded_random`, `soundscape`. The densest, richest area — real "why" prose (rationale for constants, pacing, geometry) mixed with the worst hard-wrap offenders. Mostly reflow, some rewrite; little outright deletion expected. Turned out: `animated_typography`, `away`, and `soundscape` had no comments at all; everything else was already good "why" content, just hard-wrapped — pure reflow, nothing deleted. `tsc --noEmit` clean afterward.

### `src/thinking_visuals/` root + `panels/` + `thumbnail/` — in progress

22 files: root — `custom_style_controller`, `custom_style_dialog`, `custom_style_user`, `custom_styles`, `fps_counter`, `performance_hint`, `thinking_visual`, `thinking_visual_catalog`, `thinking_visual_content`, `thinking_visual_overlay`, `thinking_visual_shelf`; `panels/` — `clouds_in_the_sky_controls`, `fractal_clouds_WebGL_controls`, `fractal_clouds_controls`, `meadow_controls`, `world_panels`; `thumbnail/` — `clouds_in_the_sky_thumbnail`, `fractal_clouds_thumbnail`, `thumbnail`, `thumbnail_filters`, `thumbnail_params`, `thumbnail_scene`. Heavier on JSDoc blocks — the first place to check for doc comments that just restate a function's name.

### `src/otis/`

21 files. Orchestration and prompt-assembly logic. Check register drift here specifically.

### `src/dev/`

12 files, including `lab/`. Console helpers and dev-only lab tools. Same rules apply regardless of the throwaway surface.

### `src/anthropic/` + `src/storage/`

8 + 10 files. The model-client seam and the persistence layer.

### Long-tail sweep

`src/diagnostics/`, `src/ui/`, `src/pages/` (20 files, ~8 comment lines total), `src/fonts/`, `src/localisation/`, `src/markdown/`, `src/preload/`, `src/theme/`, `src/visual_representation/`, the root `src/*.ts` files, and all of `tests/`. Comment density here is near zero already — a grep-driven stragglers pass rather than a file-by-file read.

## Per-file process

For every comment found:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Reflow** — the content is fine, it's just mechanically hard-wrapped mid-sentence; join it back into a single logical line so the editor's own soft-wrap does its job.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Keep** — already compliant, leave it.

State which of Delete/Reflow/Rewrite/Keep each comment gets, as you go — don't just apply the edit silently.

The golden question for judging any Delete/Rewrite call on a concrete value, name, or fact: what would a code change do to this comment? If a nearby code change could make it quietly wrong without anyone touching it, it doesn't belong in prose (see the rules recap above).

No subagents or workflows for this by default: workflow-agent claims about "is this comment redundant" would need the same manual verification as doing it directly, and adversarial review isn't a default here either (`prompts/Workflows_and_reviews.md`). If a specific area turns out large enough to want delegating, that's a separate ask — named agent(s), model, and why, before spawning anything.
