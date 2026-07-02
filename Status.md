# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**M0–M3 and SQ1 (i18n) are complete and verified against code.** A code-grounded verification pass (this session) confirmed it: `tsc` clean, the **whole test suite** passes, `npm run build` green. The app walks the full journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (the shipped target is Opus for Otis + Haiku for the auxiliary calls; while building, the user hand-picks models freely).

The roadmap was **re-sliced** into smaller, genuine milestones with **architecture-checks at the boundaries**, each closing with a test-reconciliation step — see `planning/roadmap_and_milestones.md`. Deferred M3 polish is parked in `planning/M3_TBD.md`.

**Appearance page layout is done.** Config → Appearance and the onboarding appearance step now share a **full-width, two-column layout**: all controls in a left rail beside a **content-sized, sticky live preview** on the right. The preview hugs the sample (rather than stretching), so each font's own character shows. `tsc`, build, and the full suite stay green; it scales cleanly through Large (Jumbo scrolls, by design).

**M4 — The Notebook: the mechanism is live (Build increments 1–3 done, verified this session).** The notebook is a real per-user store and Otis now maintains it through tools during a Topic turn. `tsc` clean, full suite green (**129 tests**):
- **Store** — a new per-user `notebooks` IndexedDB store (`src/storage/notebook_store.ts`); the former `character_sheet` moved out of the profile into `pages["Who I'm thinking with"]`; `user_context` repointed to the notebook special page + dynamic page titles (`user_situation` stays on the profile).
- **Tool loop** — a tool-agnostic agentic loop in the seam (`run_otis_tool_turn` / `drive_tool_loop`): create → run tools → `tool_result` (string + `is_error`) → re-call until `end_turn`, with a runaway guard; the pure core is unit-tested.
- **Notebook tools** — the five `notebook_*` tools (`src/otis/notebook_tools.ts`), `strict: true`, teaching-error rules in a pure `evaluate_notebook_tool`, wired into the live Topic turn (`execute_pending_turn`); tool-turn `max_tokens` raised to 4096.

**Notebook-stance + naming pass (this session).** Fixed the "About you" bug where Otis, never told the reserved key, invented its own page: the live Topic turn was handing over the `notebook_*` tools with **no stance prose at all**. Now:
- The special-page key is **`Who I'm thinking with`** (renamed from `about the user` — drops the engineering word "user" and matches `Otis.md`'s first-person voice), matched **case/apostrophe-normalised** so the model's casing can't fork a second special page. Cascade + docs renamed to the one wording.
- New always-on prose layer **`otis/notebook_stance.md`** (first-person), wired into the assembler between intent and user-context; the user-context heading is unified to **`# Who I'm thinking with`**.
- Onboarding no longer writes the `"example about-the-user page"` stub — it writes a **thin but real** starter special page in Otis's voice. (The real structured-output seed is still pending — see Next step.)
- New dev helper **`dump_notebook()`** (window, mirrors `tabula_rasa`) prints every stored notebook cleanly for copy-out.

*Note:* existing dev notebooks still key the special page under the old name — run `tabula_rasa()` and re-onboard to pick up `Who I'm thinking with`.

The five design decisions behind the mechanism are recorded across `planning/` (roadmap M4, `otis_notebook.md`, `model_providers.md`, `data_and_storage.md`).

## Next step

**First: rework the notebook page wording (small, discuss before editing).** The "home page" retirement stands, but the sweep replaced it with "special page" *everywhere* — way too many "special"s. Agree the lighter form with the user first, then apply it narrowly. Likely direction: refer to the page by its title, **`Who I'm thinking with`**, nearly everywhere (code identifiers, comments, docs), keeping at most one defining "one page is special" mention in `planning/otis_notebook.md`. No repo-wide sweep without explicit agreement on the exact target wording and scope.

**Then: M4 — meet-Otis testing rounds continue, then the realm seam.**

**The seed fork is resolved (this session): the separate structured-output seed call is retired.** The special page is born at meet-Otis by Otis's own hand — starter page written at open, `notebook_*` tools handed over, the wrap (either party: the user's decline button or Otis's `end_meeting` tool) leads Otis's first whole-page integrate. One page mechanism end-to-end; the starter page is the floor if no write lands. Alongside it, a new cross-cutting decision: **every conversation with Otis persists in full, turn by turn, always** — Topics already do; out-of-Topic conversations get their own per-user record. The cascade is updated (data_and_storage, new_user_onboarding, prompt_composition, otis_notebook, roadmap M4/M5).

1. **Meet-Otis, live — BUILT, awaiting the user's first real run.** The per-user out-of-Topic `conversations` store (meet-Otis now, M5 situation-creation reuses it; `dump_conversations()` dev helper) · the live meet-otis step (own thin composer — the Topic prompt box is lifecycle-coupled; banter-light, no reveal gate; the wrap button sends its label as the user's closing message, then Continue) · onboarding records its **post-promotion step in session_state** and `initial_route` resumes it, so a reload no longer silently truncates onboarding (the wrap is a `wraps` marker on the closing turn, `wrapped` is set only once its reply lands). **Requires `tabula_rasa()`** — the DB stays version 1, so the new store only exists after a reset.
   **Onboarding flow & prose rework (this session):** the meet-Otis opening is now **authored interface copy** — Otis's self-introduction plus the one open **"who are you?"** — persisted as Otis's completed first turn (no model call for the greeting; EN/DE in the catalogs, the sit-down kickoff message localised with it); the composer shows **only on the user's turn** (hidden while loading, while Otis thinks, and after the wrap); the **welcome and "What this is" pages are unified** into the single "All the time in the world." page (the `explain` step removed; the config-hub re-read serves the same canonical page); `meet_otis.script.md` rewritten to the listening stance after the authored opening. Co-decisions recorded in `planning/new_user_onboarding.md` (+ cross-refs in `otis_notebook.md`, `prompt_composition.md`).
   **First live-testing round folded back in:** the opening now ends on the bare "who are you?" (the hint list implied answers "count" — dropped); the user-side wrap button is **"I'd rather not say at the moment."** (label sent verbatim as the closing message); Otis ends the meeting itself via the new **`end_meeting` tool**, called in the same turn as the page-write and farewell — fixes the observed drift past its own goodbye into Topic-thinking ("what's on your mind?"); `otis/notebook_stance.md` now excludes app matters (above all the interface language — `language_hint` covers it) from the notebook.
   **Second testing round folded back in:** whose-turn clarity is complete — Otis's previous reply leaves the screen while it thinks (only the status line speaks); the decline button shows **only under the opening question**; the script makes **one round of gathering the default** (close right after the first answer — write page → `end_meeting` → farewell — unless the user plainly wants to keep talking). The user hand-tuned `notebook_stance.md` (one-special-page framing, language-note rule). The authored texts remain **drafts to iterate in-app**.
   **Naming: "home page" is retired for the notebook (stands), but the replacement overshot.** A repo-wide sweep put "special page" into code identifiers (`notebook_special_page_title`, `is_special_page_title`, `Otis_user_context.special_page`), tool teaching strings, comments, tests, and the whole planning cascade — far too many "special"s. **Rework pending — see Next step.** (Only the app's actual Home keeps the "home page" name; `archive/` and `anthropic_experiments/` were left untouched as history.)
2. **Realm seam.** Reuses the proven loop: add the assembler realm slot, the `read_realm` tool, and compose the authored realms.

Close with **test reconciliation**, then **arch-check #2** (worth an adversarial multi-agent review of the notebook diff first). The user tests continuously; the notebook itself only becomes really testable once the pieces (seed, meet-Otis, onboarding) are assembled.

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
