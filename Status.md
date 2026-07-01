# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**M0–M3 and SQ1 (i18n) are complete and verified against code.** A code-grounded verification pass (this session) confirmed it: `tsc` clean, the **whole test suite** passes, `npm run build` green. The app walks the full journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (the shipped target is Opus for Otis + Haiku for the auxiliary calls; while building, the user hand-picks models freely).

The roadmap was **re-sliced** into smaller, genuine milestones with **architecture-checks at the boundaries**, each closing with a test-reconciliation step — see `planning/roadmap_and_milestones.md`. Deferred M3 polish is parked in `planning/M3_TBD.md`.

**Appearance page layout is done.** Config → Appearance and the onboarding appearance step now share a **full-width, two-column layout**: all controls in a left rail beside a **content-sized, sticky live preview** on the right. The preview hugs the sample (rather than stretching), so each font's own character shows. `tsc`, build, and the full suite stay green; it scales cleanly through Large (Jumbo scrolls, by design).

## Next step

**M4 — The Notebook** (the first real load-test of the spine). In order:

1. **Opening fix — DONE (verified).** The **active-topic pointer + turn-draft are now per-user** — a `session_state` blob keyed by `user_id` in the new `session_state_store` (still synchronous localStorage). The onboarding-promotion **bleed is closed structurally** (a new user's namespace is simply empty) and **user-switching is loss-free** (each user keeps their own; a switch still lands calmly on Home). `tsc`/full suite/build green; new `tests/storage/session_state_store.test.ts` pins the isolation. See `planning/data_and_storage.md`. *(Manual in-app pass done — added users, started a Topic + draft, switched around freely: no bleed, resume + draft hold. Aside surfaced: there is no in-app way to remove a user once added — parked in `planning/future_ideas.md`.)*
2. **where-to-drive — DONE (verified 2026-07-01).** Both shapes work **browser-direct on Haiku**: schema-valid **structured output** (`output_config.format`) for the `about the user` seed, and the `notebook_*` **tool-call round-trip** (plain-language string result + `is_error`, teaching errors, `strict` usable). Even Haiku lists → reads → whole-page-integrates without spawning dynamic pages. Nothing in the notebook/assembler plan needs rethinking. Spike + findings: `anthropic_experiments/notebook_and_structured_output/`; folded into `planning/model_providers.md` and `planning/otis_notebook.md`.
3. **Build — decided, ordered (next).** Five design calls settled this session and recorded in `planning/`: seed = a **single markdown field** stored verbatim; the home page **moves into a new per-user `notebooks` IndexedDB store** (`character_sheet` leaves the profile, `user_situation` stays); a **hand-rolled, tool-agnostic** tool loop (no Zod/beta); `strict: true`; **no streaming** (deferred reveal); a raised tool-turn `max_tokens`. Steps, by dependency:
   1. **Store** — the `notebooks` store + migrate `character_sheet` → `pages["about the user"]` + repoint `user_context` (home page + dynamic page titles).
   2. **Tool loop** — a tool-agnostic seam entry that stops discarding `tool_use` and round-trips `tool_result` until `end_turn`.
   3. **Notebook tools** — the five `notebook_*` handlers (string + `is_error`, teaching errors from the spike) wired into `execute_pending_turn`. *The notebook is now real — the arch-check #2 load-test.*
   4. **Seed → meet-Otis** — the structured-output seed call writes the home page at onboarding close; then a **minimal** live meet-Otis conversation.
4. **Realm seam — after the notebook is verified.** Reuses the proven loop: add the assembler realm slot, the `read_realm` tool, and compose the authored realms.

Close with **test reconciliation**, then **arch-check #2**. (Arch-check #1 — the code-grounded verification — is done.)

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
