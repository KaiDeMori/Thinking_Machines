# Project history — how we got here, and the bumps along the way

*Archival. Nothing in the active doc cascade routes here, by design — `Status.md` stays lean, the roadmap stays forward-looking, and this holds the rest: the arc, the corrections, the why-it-changed. Append in spirit; never required reading.*

## The arc so far

- **Genesis.** Otis (originally named "Soki") was conceived not as a character but as *the precise way we use the model* — a calm, anti-engagement thinking companion, the constructive arm of the *Notes on a Quiet Universe* essays. The original design session's keepsake lives in `archive/Original_Session_Essence.md`.
- **M0 → M1 + FC1–FC5.** Skeleton (Vite + TS + Vitest) → walking skeleton (thinnest path through every layer) → the flow correction that gave it real bones (router, Home hub, conversation view, persist-early lifecycle, per-user namespacing, routed onboarding).
- **M2.** No placeholders — real intent layers, welcome/explain/intro copy, real Topic titles.
- **M3.** The experience layer — deferred reveal, real theming, and all three thinking visuals (clouds in the sky, animated typography, away).
- **SQ1.** Internationalisation (English / Deutsch), interface-only; the conversation and Otis's instructions stay English.
- **The build-principle inversion.** The persona was reclassified from a *de-riskable milestone* (judge it from transcripts) to **unmeasurable craft** — the only real test is a curious human using the app. So a complete, polished, placeholder-free app became the most pressing work, with development on **Haiku** for cheap iteration.

## The milestone re-slice (this session)

The old M4/M5 "bundles" were uneven — "The Notebook" alone carries a milestone's weight — so the forward plan was re-sliced into smaller, genuine milestones: **M4 Notebook → M5 Mood-flow → M6 Find-the-error → M7 Backup/Restore**, each pinning its own dependencies. Also decided:

- **The "human check" is retired as a schedulable step.** The builder uses the app continuously; judging Otis's *feel* and tweaking the *translations* are continuous craft, never gates.
- **Architecture-checks live at milestone boundaries** (double duty: closes the one behind, opens the one ahead), and each milestone **closes with test reconciliation**.
- **where-to-drive:** just-in-time API spikes per milestone, recorded in `anthropic_experiments/` so later milestones reuse rather than re-spike.
- **Backup/restore is deliberately last** — it mirrors the entire persistence schema, so building it early would freeze the schema and resist change. Pre-release we reset storage freely, so deferring costs nothing.

## Arch-check #1 — the code-grounded verification (this session)

We verified the documented state against actual code — no guesswork; every fan-out agent's claim was re-read against the source before it became fact. The app is sound (`tsc` clean, 101 tests, build green). Where the docs had drifted:

| | Docs said | Code actually does | Resolution |
|---|---|---|---|
| **Model** | Opus is the substrate | `otis_primary_model_id = "claude-sonnet-4-6"`; live turn uses **Haiku**; no Opus id in code | Intentional — dev hand-picks models; shipped target Opus + Haiku auxiliary. Comment added at the model pin. |
| **Prompt layers** | character + intent + user_context + **realms** + activity | assembler composes **4** (no realm slot); realm/activity `.md` never imported; `active_activity` always null | Realm seam is a **real build** at M4, not a wiring |
| **"Ancient style"** | named in onboarding copy | only a stale code comment; theme options are exactly light/dark/pastel | Comment fixed; the TBD themes move to `planning/M3_TBD.md` |
| **Namespacing** | per-user (FC4) | profiles + topics per-user; **API key per-install** (correct); active-topic pointer + turn-draft **global** | Make the pointer + draft per-user — the **M4 opening step** |
| **Test count** | "98" / "58" | 102, now **101** after the hygiene consolidation | corrected |
| **Visrep** | (implied done) | selection shows text buttons only; picker images exist but unshown; no "mugshot" concept; mood images don't exist | selection-image work → `M3_TBD.md`; mood images → M5 |

## The architecture sniff — smells parked for the arch-checks

Recorded here for the boundary checks rather than fixed now (the app works; these are hygiene/architecture, not bugs):

- `otis_primary_model_id` (Sonnet) is unused in the call path — the live call is hard-wired to Haiku (intentional dev default).
- `active_activity` slot + the realm/activity `.md` files = wired-but-unused / dead authored content (lands with M4 realm + M6 activity).
- Onboarding feeds Otis a **hard-coded placeholder** `character_sheet` ("example character sheet") — the real seed is M4.
- Abandoned onboarding leaves **empty-username records** in localStorage with no cleanup (filtered out by a `username !== ""` sentinel).
- `resume_unfinished_turn` says "retry once" but has **no max-attempts guard** → a perpetually-failing turn re-sends on every reload (a cost footgun; **parked** — pre-release, single-user, low volume).
- A couple of `Intl`/format constants are hand-synced (`scene_image_extension` vs. the AVIF converter's output extension).
- `indexed_db` is at version 1 with no migration story (fine pre-release; relevant to M7 backup/restore).
- `request_otis_reply` is reused by the non-Otis quick-Haiku call (a mild naming mismatch).
- `create_user()` has **no production caller** but is a **test helper** — kept, not dead code.
- Theme/visrep back-compat is asymmetric: `resolve_visual_representation` matches the legacy label explicitly, `resolve_theme_id` only prefix-matches (folds into the M3_TBD theme rework).

## Decisions made (this session)

- **Model:** Opus primary + Haiku auxiliary shipped; dev = hand-picked freely.
- **Realm seam:** a real build at M4 (no slot exists today).
- **Namespacing fix:** the M4 opening step.
- **Retry-guard footgun:** parked (record-only).
- **Locale id:** the spelled-out, lowercase, language-neutral keys `english`/`deutsch` (default `english`); the matcher tightened to exact-id (no abbreviations or regional tags). A standard **BCP-47 tag** is derived via a small map (`english → en`, `deutsch → de`) wherever `Intl`/`lang` needs one. The model-facing `language_hint` stays the **English** language name, framed as the **preferred reply language** — language, never nationality.
- **Tests:** never a gate during source/arch-check work (`tsc`/`build` are the structural net); each milestone closes with a deliberate **test-reconciliation** step.

## The hygiene batch (this session)

Verified green (`tsc` · 101 tests · build): the model comment; the language-id spell-out + tightened matcher (+ updated locale tests); the stale-comment fixes (`theme_application.ts`, `thinking_visuals.css`); a new `update_effective_current_user()` that removed the onboarding write-ordering fragility (language/theme/visrep now all write through it); `create_user()` kept; the assembler hint reworded to "Preferred reply language".

## Doc reconciliation notes

- `technology.md`'s *Multi-language* decision frames the locales as `en-us`/`de-de`; the implemented id form is `english`/`deutsch`. The decision's **intent** (English default, German as the second locale, interface-only) stands — the implementation truth lives in `internationalisation.md`. `technology.md`, a decision doc, was left untouched.
- `Original_Session_Essence.md` (frozen in the pre-rename "Soki" naming) is a historical keepsake. The original `Otis_rename` plan had kept it in `planning/`; it has since been **moved to `archive/`** to sit with the other historical records, its link to the rename doc fixed to match.

## The appearance page, finished (a later pass)

The reading/code-font and size controls and their **shared appearance step** (live preview and all) graduated from the `M3_TBD.md` backlog into shipped code, and the font-*family* switcher settled — per-category memory, a reserved footprint, and option buttons that hold steady as you flip Serif / Sans / Legibility. In the same pass we retired **test-count numbers** from the active docs in favour of "suite green": the count rotted on every test touched and signalled nothing the green-gate doesn't already carry — convention now recorded in `testing_strategy.md`.

## M4 — the Notebook, built (mechanism live)

The notebook went from design to a working mechanism: a per-user `notebooks` IndexedDB store, a tool-agnostic agentic tool loop in the seam, and the five `notebook_*` tools with plain-language error messages. The old character sheet left the profile and became the notebook's reserved page, `Who I'm thinking with` — born empty when the user meets Otis, written by Otis's own hand at the close. The interim "special / home page" naming was retired in favour of **reserved** (always present) vs **dynamic** (every other) pages. The separate structured-output seed call was retired too: one page mechanism end-to-end. Design recorded across `planning/` (roadmap M4, `otis_notebook.md`, `data_and_storage.md`, `model_providers.md`).

## Meet-Otis and the onboarding rework

Meet-Otis became a real, live conversation — its own thin composer, no reveal gate — persisted in full like every conversation with Otis (a new per-user `conversations` store). The opening (Otis's self-introduction plus the one open "who are you?") is authored interface copy; the model speaks only from the user's first answer onward. Either party wraps: the user's "I'd rather not say at the moment" button or Otis's own `end_meeting` tool. Onboarding settled to **language → theme → name → one welcome / what-this-is page → meet Otis → Home**.

The **situation/location beat was scratched** — location was a leaky, culture-specific proxy for the real signal (the person's communication situation: bandwidth, privacy, energy). Any revival will be a lightweight mood hint riding the notebook, not a situation store. The onboarding step and all its design were removed from the cascade; the only trace left behind was vestigial `user_situation` plumbing.

## The consolidation pass

A dedicated cleanup phase across the four content layers: reset `Status.md` and the roadmap from history-books back to lean; removed the vestigial `user_situation` profile cluster (the last trace of the scratched situation beat); swept code comments back to the better-comments standard (why over what, no history, no cross-reference back-links); and trimmed history residue from the planning cascade.

— Opus 4.8, just passing through 🖖
