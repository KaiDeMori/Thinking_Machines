# De-Commentification plan

The recurring pass over source-code comments: delete what shouldn't exist, reflow what's hard-wrapped, rewrite what's worth keeping but poorly stated. Trigger doc: `prompts/De-Commentification_Time.md`. Rule sources: the user's global `better_comments`, `loose_snake_case_general` instruction files, and this repo's `CLAUDE.md` ("never hard-wrap prose").

## Resuming in a new session

This is a multi-session pass — a fresh session has no memory of prior turns. This file, plus what the session-start hook injects automatically, is the entire hand-over. No other file needs reading first.

The ritual that starts every one of these, verbatim, from `prompts/De-Commentification_Time.md`:

> # De-Commentification Time
>
> It's that time of the year again 😅.
> I know you love it, we both do.
>
> Going through what other agents and humans have written and deleting it is fun! 🥳
>
> Let's please not forget that there is still a quite serious part of this: Writing the actually *better* ones when necessary 😉.
>
> And of course: telling which is which.
>
> Almost ZEN ☸
>
> Apart from our "Better Comments" rules, ther might be some necessary and project specific reading material attached too 😊.
>
> There are also a lot of comments that violate the "no hard line-breaks" rule and have line breaks mid-sentence all over them. As we both know that is unacceptable and becomes comical when a modern editor breaks those lines *again*.
>
> We always divide our "playing field" into manageable areas before we start with the edits.
>
> Create a new file `De-Commentification_plan.md` that details the shenanigans we have ahead of us 🤭
>
> And remember: foul language and some cursin' can be fun, but morbid metahphors are a no-go.
>
> As usual, we start by doing the following:
> Recite the rules for better comments, line-breaks and naming in a list (brief short sentences)

A session-start hook injects four instruction files automatically (they show up as a system-reminder at the very start of the session — nothing here needs to duplicate their full text):
- `NO_GIT.instructions.md` — never run `git` or `gh`.
- `NO_Otis_markdown.instructions.md` — never read `*.realm.md` or `*.intent.md` files; they're user-authored and Otis-facing.
- `better_comments.instructions.md` — the Better Comments rules.
- `loose_snake_case_general.instructions.md` — the naming rules.

Compact recap of what those rule files actually say (full text lives in the instruction files themselves):

**Better comments** — say why/how, never what; timeless only (no dates, versions, "used to be"); no project/feature names unless truly needed; no concrete values unless needed to understand the code; delete a comment the code already states; delete a doc block that only restates the function's name; a longer name beats a comment; proper doc comments for functions/classes/modules, inline comments only when necessary.

**Line-breaks** — never mechanically hard-wrap prose, let the editor soft-wrap; never strip an intentional line-break; any comment hard-wrapped mid-sentence gets reflowed to one logical line.

**Naming** — `Loose_snake_head_case` for classes and class-bearing files, `loose_snake_case` for everything else; full English words over abbreviations (`DB`/`SQL`/`JSON`/`UI`/`API` stay as-is); an abbreviation keeps its normal casing inside a name; no leading/trailing underscores; casing is case-sensitive; existing names don't get touched without an explicit, dedicated request — flag naming oddities to the user in chat if truly unsure, don't judge or fix them as part of this pass.

Where things stand: Area 1 is done (marked **[DONE]** below, with what was found). Area 2 is next — see its entry below for the exact file list. Work through it using "Per-file process" below, then mark it **[DONE]** the same way before moving to Area 3.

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

2. **`src/thinking_visuals/` root + `panels/` + `thumbnail/`** (22 files: root — `custom_style_controller`, `custom_style_dialog`, `custom_style_user`, `custom_styles`, `fps_counter`, `performance_hint`, `thinking_visual`, `thinking_visual_catalog`, `thinking_visual_content`, `thinking_visual_overlay`, `thinking_visual_shelf`; `panels/` — `clouds_in_the_sky_controls`, `fractal_clouds_WebGL_controls`, `fractal_clouds_controls`, `meadow_controls`, `world_panels`; `thumbnail/` — `clouds_in_the_sky_thumbnail`, `fractal_clouds_thumbnail`, `thumbnail`, `thumbnail_filters`, `thumbnail_params`, `thumbnail_scene`). Heavier on JSDoc blocks — the first place to check for doc comments that just restate a function's name. **This is the next area to run.**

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
