# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**M0–M3 and SQ1 (i18n) are complete and verified against code.** A code-grounded verification pass (this session) confirmed it: `tsc` clean, the **whole test suite** passes, `npm run build` green. The app walks the full journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (the shipped target is Opus for Otis + Haiku for the auxiliary calls; while building, the user hand-picks models freely).

The roadmap was **re-sliced** into smaller, genuine milestones with **architecture-checks at the boundaries**, each closing with a test-reconciliation step — see `planning/roadmap_and_milestones.md`. Deferred M3 polish is parked in `planning/M3_TBD.md`.

**Appearance page layout is done.** Config → Appearance and the onboarding appearance step now share a **full-width, two-column layout**: all controls in a left rail beside a **content-sized, sticky live preview** on the right. The preview hugs the sample (rather than stretching), so each font's own character shows. `tsc`, build, and the full suite stay green; it scales cleanly through Large (Jumbo scrolls, by design).

**M4 — The Notebook: the mechanism is live (Build increments 1–3 done, verified this session).** The notebook is a real per-user store and Otis now maintains it through tools during a Topic turn. `tsc` clean, full suite green (**129 tests**):
- **Store** — a new per-user `notebooks` IndexedDB store (`src/storage/notebook_store.ts`); the former `character_sheet` moved out of the profile into `pages["Who I'm thinking with"]`; `user_context` repointed to the notebook home page + dynamic page titles (`user_situation` stays on the profile).
- **Tool loop** — a tool-agnostic agentic loop in the seam (`run_otis_tool_turn` / `drive_tool_loop`): create → run tools → `tool_result` (string + `is_error`) → re-call until `end_turn`, with a runaway guard; the pure core is unit-tested.
- **Notebook tools** — the five `notebook_*` tools (`src/otis/notebook_tools.ts`), `strict: true`, teaching-error rules in a pure `evaluate_notebook_tool`, wired into the live Topic turn (`execute_pending_turn`); tool-turn `max_tokens` raised to 4096.

**Notebook-stance + naming pass (this session).** Fixed the "About you" bug where Otis, never told the reserved key, invented its own page: the live Topic turn was handing over the `notebook_*` tools with **no stance prose at all**. Now:
- The home-page key is **`Who I'm thinking with`** (renamed from `about the user` — drops the engineering word "user" and matches `Otis.md`'s first-person voice), matched **case/apostrophe-normalised** so the model's casing can't fork a second home page. Cascade + docs renamed to the one wording.
- New always-on prose layer **`otis/notebook_stance.md`** (first-person), wired into the assembler between intent and user-context; the user-context heading is unified to **`# Who I'm thinking with`**.
- Onboarding no longer writes the `"example about-the-user page"` stub — it writes a **thin but real** starter home page in Otis's voice. (The real structured-output seed is still pending — see Next step.)
- New dev helper **`dump_notebook()`** (window, mirrors `tabula_rasa`) prints every stored notebook cleanly for copy-out.

*Note:* existing dev notebooks still key the home page under the old name — run `tabula_rasa()` and re-onboard to pick up `Who I'm thinking with`.

The five design decisions behind the mechanism are recorded across `planning/` (roadmap M4, `otis_notebook.md`, `model_providers.md`, `data_and_storage.md`).

## Next step

**M4 — finish the Build, then the realm seam.**

> **Being re-thought in a fresh conversation (user's call).** The whole **onboarding → notebook seed** approach is reopened — *how* the home page gets first written, and how meet-Otis works around it. The d1/d2/d3 fork below is the **current framing to challenge**, not a committed plan. Start the new conversation from here.

1. **Real seed → meet-Otis (the reopened question).** The stub is gone (thin starter page ships now), but the **structured-output seed call** — the **new call shape** in the seam (`messages.parse` / `output_config.format`), single markdown field stored verbatim — still needs to land. Open fork: **what does it seed from?** meet-Otis is still a placeholder with *no conversation*, and a seed call summarises a conversation. Current options: **(d1)** build a minimal live meet-Otis conversation first, then seed over it (the real M4 step, more work); **(d2)** keep the thin starter for now and defer the seed call until the conversation exists; **(d3)** seed from minimal known facts (name/language), no conversation.
2. **Realm seam.** Reuses the proven loop: add the assembler realm slot, the `read_realm` tool, and compose the authored realms.

Close with **test reconciliation**, then **arch-check #2** (worth an adversarial multi-agent review of the notebook diff first). Increments 1–3 are green but have **not yet had a real human try in the running app** — a natural next thing to do.

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
