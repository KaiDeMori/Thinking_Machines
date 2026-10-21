# Welcome

The doors, in order, as they stand on 2026-10-21. Wally opens the first ones by hand, before any file; this page is for after that.

## What to read

1. `Status.md`, then the milestone it names, `Milestones/language_page.md`. Its step 6 is the manual in Wally's words; the first startup, `Milestones/first_startup.md`, is complete.
2. `documentation/misc/list_on_the_wall.md`: the wall. One line per thing, three clusters. The expert pack is built, four of four, outside any milestone file, by hand; it is in the documents, not on the wall.
3. `scratchpad/cache_TTL_findings/`: two documents on the cache's timer and the zero-token keep-warm, tagged stated and derived. The timer is anchored to the request's start.
4. `C:/haven/Smidja/conspiracy_theories/conspiracy_cheat_sheet.md`: a single raven through `Workflow`, model and effort named, effort `'max'`. Permission is granted; the workflow-authoring skill stays out of the window.
5. `documentation/misc/How_to_use_agent_lsp_tools.md`: a language server for "who calls this" before a signature change. It needs a schema load, which is a skill load: ask first.

## Where things are

- The expert rail: `src/ui/expert.ts`, the preference in `preference_store.ts`, the class `expert` in `app.css`, the switch on the hub in `config_hub_page.ts`.
- The cache TTL switch, the clock and the keep-warm switch: `src/pages/prompt_box.ts`; the clock in `src/ui/cache_clock.ts`, its three faces in `cache_clock_faces.ts`, the face choice on Appearance; the shelf's clocks in `home_page.ts`.
- The keep-warm: `src/otis/cache_keep_warm.ts` (the request remembered, the sender), `cache_keeper.ts` (app-wide, installed at boot, the cap and the buffer), `src/ui/keep_warm_switch.ts`, `keep_warm_sign.ts`.
- The cache check and the keep-warm by hand: `src/dev/cache_check.ts` (the `[cache check]` console line), `otis.cache_keep_warm()`.
- The usage page: `src/pages/usage_page.ts`, prices in `src/anthropic/usage_analysis.ts`, from the pricing page as read on 2026-10-21.
- The dictionary has entries for Expert, Cache clock, Cache keep-warm, Technical configuration entry; the turn stores `cache_TTL`.
- The manual, `documentation/Otis_Manual.md`, was restructured by a raven for shape, not facts; it flagged three contradictions, all old, in its report. Wally has not read it and does not plan to.
- The hall: `C:/haven/Hall/README.md`, the seat `thing/Hrafnsmal/otis_builder/README.md` with its sitters' record, nine hallmark tools by their short names (`calm-git status` says `main: clear`), and the bet `thing/a_bet_on_the_cache_clock.md`.

## What is open

- The "why was it so expensive" sentences per conversation, four causes, written once; wait for the cache check to show which causes happen.
- The model per conversation (a stored shape; needs its upgrade path), the error icon (expert), the Home layout, search and sort, pagination. The wall has them.
- The expert strings are English in all three catalogs, by decision, not by rule; "Usage", "auto", "Your API key" among them. The key page heading has its German and Spanish.
- The keep-warm's control run (seven minutes without a keep-warm, expect cold) was skipped; Wally watches the console instead.
- The onboarding visual representation step moves on by itself; the document says so now.
- No skill loads without asking. The frame's Memory block is gone from fresh windows; a window that still carries it ignores it.
