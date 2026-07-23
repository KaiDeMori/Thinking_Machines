# Roadmap and milestones

The ordering of what is built and what is next. This is the one place that records build status, and the one place `[OPEN]` markers appear. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps. Development runs the main turn on `otis_model` = Sonnet and auxiliary calls on `auxiliary_model` = Haiku; the shipped target sets `otis_model` = Opus, auxiliary calls staying on Haiku. See `platform/model_providers.md`.

## Milestone discipline

Small, coherent milestones, each pinning its own dependencies. A milestone opens with just-in-time API learning (a throwaway spike recorded in `anthropic_experiments/`, so later milestones reuse the finding rather than re-spike), does its steps, and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture-checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

## Done

Verified against code — `tsc` clean, suite green, build green.

- **M0** — Skeleton (Vite + TypeScript + Vitest; repo layout; API-key config page).
- **M1** — Walking skeleton (thinnest path through every layer; survives reload), with the router, the Home hub, the conversation view, the persist-early lifecycle, Config/Users/per-user namespacing, and the onboarding sequence.
- **M2** — Real intent layers, welcome/intro copy, real Topic titles.
- **M3** — Experience layer: the deferred reveal, hand-rolled theming (light/dark/pastel), all three thinking visuals (clouds in the sky, animated typography, away), and the shared appearance step (fonts, size, live preview).
- **i18n** — English and Deutsch, interface only; the conversation and Otis's instructions stay English. Locale ids are the spelled-out `english`/`deutsch`.
- **Preload** — the font-preload screen after the connection test, before onboarding.
- **M4 — notebook mechanism + realm seam** — the `notebooks` and `person_information` stores, the tool-agnostic tool loop, the five `notebook_*` tools plus `person_information_write`, and meet-Otis seeding the person information. The realm seam: the `read_realm` tool, a registry gathered at build by a flat glob of the realms folder and parsed from each realm file's YAML frontmatter, and a generic tool-bundle composition seam (`compose_tool_bundles`). Both the topic turn and meet-Otis carry the realm bundle.
- **Visual worlds — the thinking visuals, the shelf, custom styles, and the earned clouds topic.** Three cloud worlds (`clouds_in_the_sky`, `fractal_clouds` on SVG, `fractal_clouds_WebGL` on the GPU) over a shared worker-painted meadow and one capped frame loop, each sealed in its own shadow root; the two-band shelf of shipped and per-user custom styles (IndexedDB-backed, captured emblems); and per-world watch time that, past a threshold, surfaces the one earned `clouds_in_the_sky` topic and its gated realm. Design: `experience/thinking_visuals.md`, `experience/cloud_worlds_consolidation.md`, `experience/custom_styles_plan.md`, `experience/visuals_nomenclature.md`.
- **Online tools — server-side `web_search` / `web_fetch`.** Otis reaches the web on the main turn through one coupled online realm (ground-rules prose plus the native tool specs, composed as a unit by `build_online_coupled_bundle`), gated by `enable_online_mode` and restricted to the Sonnet/Opus tier. Design: `platform/model_providers.md`, `otis/realms/realms.md`.
- **M5 — Soundscapes.** The "How about music?" topic (write side — a Listening notebook page) and the read-side thinking-time visual that suggests one soundscape (audio + environment) during the wait, drawing on the always-available soundscape realm plus the notebook, offline on Haiku. Design: `soundscapes/Soundscapes.md`.

## Forward

- **M6 — the ruse_generator.** The tool-entry persistence substrate (turn entries with to_otis / to_user renderings), the `call_model` seam, and the ruse_generator flow behind one atomic tool call. The architecture check, Part A (preparation), and Part B (the citations × structured outputs spike — each online audit step is a single call, not a call pair) are done; the flow and tool are built, wired into every topic turn, and verified live — Otis presents a ruse, the person hunts, Otis keeps the secret and confirms the find. A later resolve/assemble pass then unfolded the flow into six typed states, added refusal detection in `call_model`, moved the activity texts to flat per-state `{{}}` sections, and widened the stored entry to carry the resolved status — green on tsc, suite, and build. Remaining: the authored Otis-facing texts in Otis's voice. Design and plan: `otis/activities/ruse_generator_implementation_plan.md`; the pattern: `otis/resolve_and_assemble.md` and `otis/string_templating.md`.
- **M7 — the transparency rollout.** The resolve/assemble pattern beyond the ruse flow — **built across seven steps, `tsc`/suite/build green (344 tests), live testing underway.** Shared classification of model responses (`model_response_outcome.ts` — stop-reason and request-failure classifiers shared by both call seams); transparent error states on the main turn (a resolved failure persists as a completed turn carrying its state, replays to Otis as a machinery block in the reply slot, and shows the person a muted system-notice card — one authored source, `otis/system_notices.md`, feeds both projections so they cannot drift; all variable API detail to Otis only; English by design; no retries); the `<shown_in_chat>` visibility convention (a standing chat legend plus the `wrap_shown_in_chat` helper, source-agnostic escaping at every untrusted leaf, the ruse rendering converted); and refusal-to-fallback on the side-calls. Remaining, like M6: the authored wording (`otis/system_notices.md`'s notices and framing) is provisional, and live verification of the rarer states stays opportunistic. Design and as-built: `otis/transparency_rollout_plan.md`.
- **M8 — Backup / Restore** (deliberately last). Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install key), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send.** A turn left in `awaiting_reply` re-runs on every page reload with no max-attempts guard — a cost footgun, tolerable pre-release at single-user, low volume. M7 narrows this (turns that resolve to a failure state persist as completed and never re-run) but does not solve the genuinely in-flight interruption.
- `[OPEN]` **Away personalisation.** The away visual is architected to draw a personal line from the notebook, but currently returns a static line. It stays static until the notebook holds enough about the person.
- `[OPEN]` **ruse_generator authored texts.** The load seam is built — the Otis-facing texts live in `otis/activities/ruse_generator.activity.md`, loaded by `src/otis/ruse_generator_activity.ts`. The wording there is still provisional and awaits authoring in Otis's voice.
- `[OPEN]` **M7 system-notice wording.** The per-state chat sentences and the `to_otis_framing` line in `otis/system_notices.md` are the plan's drafts, verbatim; final wording awaits the user. English by design — never translated (M7 deliberately reversed the earlier stance that wanted error strings translated: they are technical truth). This dissolved the former `otis_no_text_reply_notice` and, with it, the untranslated `meet_otis_continue_line`, which Step 5 removed as unreachable once an empty reply became `reply_empty`.

## Beyond V1 — parked

Deferred polish lives in `misc/M3_TBD.md`; parked features and new realm ideas in `misc/future_ideas.md`; loose notes in `misc/Side-Quests.md`. Image input (drag-and-drop to leverage Opus's vision, co-thinker not critic) is parked there too.
