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

## Forward

- **Visual worlds, slice 1 — worlds, the shelf, custom styles, the meadow.** Largely built (decisions and build state: `experience/cloud_worlds_consolidation.md`): both worlds live in the catalog — `clouds_in_the_sky` (four shipped modes, locked flora pairings) and `fractal_clouds` (lab-exact operating point) — grounded by the shared meadow, whose painting runs in a Web Worker via `transferControlToOffscreen`; the shelf (placeholder images until per-style captures); the world panels — Meadow and Clouds, friendly/expert on the `M`/`C`/`E` hotkeys, the driver/author split (Author Mode completes and holds the scene, edits apply live; vocabulary: `experience/visuals_nomenclature.md`) with the Animate toggle and Respawn in the Clouds panel; the in-scene 🥵 performance hint; the dev gallery modelling worlds → settings → scene with per-settings-button persistence, Reset Scene, the state readout, and full-registry JSON export. The CSS domains are untangled (contract: `platform/technology.md`, CSS domains): each cloud world encapsulates its scene and its five domain sheets in an open shadow root, so document CSS cannot reach the worlds and they render identically in app, gallery, and probe; `app.css` holds only the shell and the element design system, with feature styling moved to feature sheets imported by their owners. Remaining to close the slice: custom styles — Save mints them into the per-user store, with the naming dialog and scene image capture — and the real per-style shelf images. Pure experience layer — no new Otis machinery, no API spike. Design: `experience/thinking_visuals.md`.
- **Visual worlds, slice 2 — watch time, earned topic-buttons, world realms.** The per-user `world_watch_time` record, per-world thresholds, one persistent earned topic-button per world, and the bundle-gated world realms with the intent-directed realm pull.
- **M5 — Music & Soundscapes.** The "How about music?" topic (the write side — a Music subject page) and the soundscape thinking-time side-call (the read side — a parallel, read-only, topic-aware call with its own thin prompt and model, web tools on, best-effort). Where-to-drive: the `web_search` shape — the first web-tools spike, which find-the-error later reuses. Deliberately reordered behind the visual-worlds slices — it comes from a different direction conceptually.
- **M6 — Find-the-error.** The ruse generator, two independent verifier calls (a citations checker and a structured-output checker, separate calls), and the transient activity layer wired into the topic turn (the assembler slot exists and is always `null` today). Where-to-drive: citations and structured outputs against the live API (web search already de-risked in M5).
- **M7 — Backup / Restore** (deliberately last). Gather persistence → zip → parse back. It mirrors the whole persistence schema (per-user IndexedDB plus the per-install key), so it is built once the schema has stopped moving; pre-release storage is reset freely, so deferring costs nothing.

## Open

- `[OPEN]` **Interrupted-turn re-send.** A turn left in `awaiting_reply` re-runs on every page reload with no max-attempts guard — a cost footgun, tolerable pre-release at single-user, low volume.
- `[OPEN]` **Away personalisation.** The away visual is architected to draw a personal line from the notebook, but currently returns a static line. It stays static until the notebook holds enough about the person.
- `[OPEN]` **Two English-only edge strings.** `otis_no_text_reply_notice` and the meet-Otis substitute `meet_otis_continue_line` ("Let's go on, then.") are not translated; both want translation or a better solution.
- `[OPEN]` **Find-the-error activity semantics.** The authored activity prose is a stub; its semantics are undecided.
- `[OPEN]` **First/second-person sweep.** Verify the whole assembled prompt holds a single frame (I = Otis, you = the person) — the user-context heading, `notebook_stance.md`, any realm body, and the meet-Otis script — with no piece reintroducing a second-person-Otis frame.
- `[OPEN]` **M4→M5 architecture-check.** The boundary check that closes M4 — deferred while the visual-worlds slice runs, not dropped.
- `[OPEN]` **After-growth fps impact.** On the test laptop a small frame-rate impact remains after meadow growth has fully completed, versus the stable 60 fps of the pre-worker state. The 🥵 sampler is now constant-time and allocation-free; if the impact persists, the next A/B gates the hint off entirely, and after that the remaining difference is the OffscreenCanvas compositing path itself.

## Beyond V1 — parked

Deferred polish lives in `misc/M3_TBD.md`; parked features and new realm ideas in `misc/future_ideas.md`; loose notes in `misc/Side-Quests.md`. Image input (drag-and-drop to leverage Opus's vision, co-thinker not critic) is parked there too.
