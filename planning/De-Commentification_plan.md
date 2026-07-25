# De-Commentification plan

The recurring pass over source-code comments: delete what shouldn't exist, reflow what's hard-wrapped, rewrite what's worth keeping but poorly stated. Trigger doc: `prompts/De-Commentification_Time.md`. Rule sources: the user's global `better_comments`, `loose_snake_case_general` instruction files, and this repo's `CLAUDE.md` ("never hard-wrap prose").

## Scope

In scope: `//`, `/* */`, and JSDoc-style comments across `src/` and `tests/`.

Out of scope:
- `external_libs/dual-range-input/` — vendored third-party source, not ours to restyle.
- `otis/` at the repo root (`otis/Otis.md`, `otis/realms/`, `otis/intents/`) — persona prose, a different writing register entirely (see `prompts/Otis_and_registers.md`). This also covers every `*.realm.md` and `*.intent.md` file, which this session's instructions forbid reading outright.
- All markdown under `planning/`, `prompts/`, `Status.md` — prose docs, not code comments; same "never hard-wrap" rule applies to them but that's a separate concern from this pass.
- `scripts/`, `evals/`, `anthropic_experiments/` — no matching source-comment content found there.

Constraint carried over from `planning/misc/Project_constraints.md`: this is pre-alpha, so no back-compat shims, no "removed" markers, no migration hedging in any rewritten comment. And per the same doc, git history is unreliable — judge whether a comment is "historic" from the code itself, never from `git log`/`git blame` (moot anyway: git usage is disabled for this session).

`src/otis/` is code, not persona — it stays in the plain, precise engineering register. Watch for comments that have drifted into Otis's voice; that's a bug per `prompts/Otis_and_registers.md`, not a style nit.

## The areas

Split for manageable review, not by any hard rule — reorder or merge freely.

1. **[DONE]** **`src/thinking_visuals/visuals/`** (15 files: `animated_typography`, `away`, `capped_frame_loop`, `clouds_in_the_sky`, `clouds_in_the_sky_enhanced`, `fractal_cloud_gl_renderer`, `fractal_cloud_population_engine`, `fractal_clouds`, `fractal_clouds_WebGL`, `meadow`, `meadow_flora`, `meadow_paint_protocol`, `meadow_paint_worker`, `seeded_random`, `soundscape`). The densest, richest area — real "why" prose (rationale for constants, pacing, geometry) mixed with the worst hard-wrap offenders. Mostly reflow, some rewrite; little outright deletion expected. Turned out: `animated_typography`, `away`, and `soundscape` had no comments at all; everything else was already good "why" content, just hard-wrapped — pure reflow, nothing deleted. `tsc --noEmit` clean afterward.

2. **`src/thinking_visuals/` root + `panels/` + `thumbnail/`** (22 files). Heavier on JSDoc blocks — the first place to check for doc comments that just restate a function's name.

3. **`src/otis/`** (21 files). Orchestration and prompt-assembly logic. Check register drift here specifically.

4. **`src/dev/`** (12 files, including `lab/`). Console helpers and dev-only lab tools. Same rules apply regardless of the throwaway surface.

5. **`src/anthropic/` + `src/storage/`** (8 + 10 files). The model-client seam and the persistence layer.

6. **Long-tail sweep**: `src/diagnostics/`, `src/ui/`, `src/pages/` (20 files, ~8 comment lines total), `src/fonts/`, `src/localisation/`, `src/markdown/`, `src/preload/`, `src/theme/`, `src/visual_representation/`, the root `src/*.ts` files, and all of `tests/`. Comment density here is near zero already — a grep-driven stragglers pass rather than a file-by-file read.

Rough comment-line counts were gathered with a blunt grep (catches false positives like SVG `xmlns` URLs and identifiers containing `previously`) — real counts surface per-file during the actual pass, these are just for sizing the areas against each other.

## Per-file process

For every comment found:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Reflow** — the content is fine, it's just mechanically hard-wrapped mid-sentence; join it back into a single logical line so the editor's own soft-wrap does its job.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Keep** — already compliant, leave it.

No subagents or workflows for this by default: workflow-agent claims about "is this comment redundant" would need the same manual verification as doing it directly, and adversarial review isn't a default here either (`prompts/Workflows_and_reviews.md`). If a specific area turns out large enough to want delegating, that's a separate ask — named agent(s), model, and why, before spawning anything.

## Order

Proposed: 1 → 2 → 3 → 4 → 5 → 6, richest and most hard-wrapped area first. Not load-bearing — say the word and we start anywhere else.
