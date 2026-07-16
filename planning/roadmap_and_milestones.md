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
- **Visual worlds, slice 1 — worlds, the shelf, custom styles, the meadow.** Three cloud worlds in the catalog — `clouds_in_the_sky` (shipped modes, locked flora pairings), `fractal_clouds` (SVG), and `fractal_clouds_WebGL` (GPU sibling, hardcoded values exposed as fields) — grounded by the shared, worker-painted meadow (`transferControlToOffscreen`) and stepped by one 30 fps capped frame loop. The world panels (Meadow/Clouds, friendly/expert on `M`/`C`/`E`), the driver/author split (Author Mode completes and holds the scene, edits apply live) with the Animate toggle and Respawn, the in-scene 🥵 performance hint, and the dev gallery/probe. The custom-styles loop end to end: the per-user store, the naming dialog with its offline-painted emblem, New/Update/Delete, and the two-band shelf with real per-style emblems (the shared `Mode_placeholder` remains only for the styleless worlds). The CSS domains are untangled — each world encapsulates its scene and its domain sheets in an open shadow root. Architecture: `experience/cloud_worlds_consolidation.md`, `experience/custom_styles_plan.md`; design: `experience/thinking_visuals.md`; vocabulary: `experience/visuals_nomenclature.md`; CSS contract: `platform/technology.md`.
- **Visual worlds, slice 2 — watch time, the one earned clouds topic, the clouds realm.** Watch time accumulates per world (`watch_time_by_world` on the stored user); the cloud worlds' summed total, crossing a threshold, surfaces the one earned topic-button through the `dynamic_topics` registry; clicking it opens a conversation whose turn swaps in the union tool bundle, letting Otis pull the gated `clouds_in_the_sky` realm. Design: `experience/thinking_visuals.md`; realm mechanism: `otis/realms/realms.md`.
- **Online tools — server-side `web_search` / `web_fetch`.** Otis reaches the web on the main turn to verify a claim or pull a concrete citation, through one coupled online realm (ground-rules prose plus the native tool specs), gated by the `enable_online_mode` config flag (`src/anthropic/anthropic_models.ts`, default on, not user-exposed). `build_online_coupled_bundle` (`src/otis/realm_tools.ts`) composes the realm entry and the native tool specs as one unit — never one without the other. Sonnet/Opus only, enforced by a typed model catalog (`Online_model_id`). Pulled ahead of M5 and decoupled from it (soundscapes dropped online tools). Design: `platform/model_providers.md`, `otis/realms/realms.md`.

## Forward

- **M5 — Soundscapes.** The "How about music?" topic (the write side — a Listening subject page) and the soundscape thinking-time side-call (the read side — a parallel, read-only, conversation-aware Haiku call with its own thin prompt, best-effort). The read side draws on the always-available soundscape realm (the single curated repertoire, also reachable by main-Otis through `read_realm`) plus the notebook, no online tools — so M5 no longer depends on the web-tools work. Deliberately reordered behind the visual-worlds slices — it comes from a different direction conceptually. Build plan (this milestone's main planning file): `soundscapes/build_plan.md`.
- **M6 — Find-the-error.** The ruse generator, two independent verifier calls (a citations checker and a structured-output checker, separate calls), and the transient activity layer wired into the topic turn (the assembler slot exists and is always `null` today). Where-to-drive: citations and structured outputs against the live API (web search already de-risked by the online-tools work).
- **M7 — Backup / Restore** (deliberately last). Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install key), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send.** A turn left in `awaiting_reply` re-runs on every page reload with no max-attempts guard — a cost footgun, tolerable pre-release at single-user, low volume.
- `[OPEN]` **Away personalisation.** The away visual is architected to draw a personal line from the notebook, but currently returns a static line. It stays static until the notebook holds enough about the person.
- `[OPEN]` **Two English-only edge strings.** `otis_no_text_reply_notice` and the meet-Otis substitute `meet_otis_continue_line` ("Let's go on, then.") are not translated; both want translation or a better solution.
- `[OPEN]` **Find-the-error activity semantics.** The authored activity prose is a stub; its semantics are undecided.
## Beyond V1 — parked

Deferred polish lives in `misc/M3_TBD.md`; parked features and new realm ideas in `misc/future_ideas.md`; loose notes in `misc/Side-Quests.md`. Image input (drag-and-drop to leverage Opus's vision, co-thinker not critic) is parked there too.
