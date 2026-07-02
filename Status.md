# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**M0–M3 and SQ1 (i18n) are complete and verified against code.** A code-grounded verification pass (this session) confirmed it: `tsc` clean, the **whole test suite** passes, `npm run build` green. The app walks the full journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (the shipped target is Opus for Otis + Haiku for the auxiliary calls; while building, the user hand-picks models freely).

The roadmap was **re-sliced** into smaller, genuine milestones with **architecture-checks at the boundaries**, each closing with a test-reconciliation step — see `planning/roadmap_and_milestones.md`. Deferred M3 polish is parked in `planning/M3_TBD.md`.

**Appearance page layout is done.** Config → Appearance and the onboarding appearance step now share a **full-width, two-column layout**: all controls in a left rail beside a **content-sized, sticky live preview** on the right. The preview hugs the sample (rather than stretching), so each font's own character shows. `tsc`, build, and the full suite stay green; it scales cleanly through Large (Jumbo scrolls, by design).

**M4 — The Notebook: the mechanism is live (Build increments 1–3 done, verified this session).** The notebook is a real per-user store and Otis now maintains it through tools during a Topic turn. `tsc` clean, full suite green (**129 tests**):
- **Store** — a new per-user `notebooks` IndexedDB store (`src/storage/notebook_store.ts`); the former `character_sheet` moved out of the profile into `pages["Who I'm thinking with"]`; `user_context` repointed to the notebook reserved page + dynamic page titles (`user_situation` stays on the profile).
- **Tool loop** — a tool-agnostic agentic loop in the seam (`run_otis_tool_turn` / `drive_tool_loop`): create → run tools → `tool_result` (string + `is_error`) → re-call until `end_turn`, with a runaway guard; the pure core is unit-tested.
- **Notebook tools** — the five `notebook_*` tools (`src/otis/notebook_tools.ts`), `strict: true`, teaching-error rules in a pure `evaluate_notebook_tool`, wired into the live Topic turn (`execute_pending_turn`); tool-turn `max_tokens` raised to 4096.

**Notebook-stance + naming pass (this session).** Fixed the "About you" bug where Otis, never told the reserved key, invented its own page: the live Topic turn was handing over the `notebook_*` tools with **no stance prose at all**. Now:
- The reserved-page key is **`Who I'm thinking with`** (renamed from `about the user` — drops the engineering word "user" and matches `Otis.md`'s first-person voice), matched **case/apostrophe-normalised** so the model's casing can't fork a second reserved page. Cascade + docs renamed to the one wording.
- New always-on prose layer **`otis/notebook_stance.md`** (first-person), wired into the assembler between intent and user-context; the user-context heading is unified to **`# Who I'm thinking with`**.
- Onboarding writes **no placeholder** into the notebook — a new notebook holds exactly one page, the reserved page, **created empty** at the meet-Otis open; Otis writes its first real content at the wrap (see Next step).
- New dev helper **`dump_notebook()`** (window, mirrors `tabula_rasa`) prints every stored notebook cleanly for copy-out.

*Note:* existing dev notebooks still key the reserved page under the old name — run `tabula_rasa()` and re-onboard to pick up `Who I'm thinking with`.

The five design decisions behind the mechanism are recorded across `planning/` (roadmap M4, `otis_notebook.md`, `model_providers.md`, `data_and_storage.md`).

## Next step

**The reserved-page rename is DONE (this session).** "special" is retired for the notebook: the page is the **reserved page** (`reserved_page`, `notebook_reserved_page_title`, `is_reserved_page_title`), paired with **dynamic** for every other page; its content is referenced by the title **`Who I'm thinking with`**. Swept across the planning cascade, `otis/` stance + script (there in Otis's own voice — no engineering word), `src/`, and tests; the one defining "one page is reserved" mention lives in `planning/otis_notebook.md`. `tsc` clean, full suite green (137 tests). Left as history: `archive/`, `anthropic_experiments/`.

**Next: finish onboarding's meet-Otis → situation flow (3 steps, agreed with the user).**

1. **Empty notebook — DONE (this session).** A new notebook holds exactly one page: the reserved page `Who I'm thinking with`, **created empty** at the meet-Otis open (no placeholder prose — the old thin-starter paragraph is removed). Otis writes its first real content at the wrap; if no write lands, the page stays empty — honest. Code + `meet_otis.script.md` + planning cascade updated. *(Re-onboard via `tabula_rasa()` to pick up the empty page.)* **Two fixes from the first live run:** the reserved-page **heading is now derived from `notebook_reserved_page_title`** (single source of truth — the old second hard-coded copy in the assembler is gone) and **always renders when the page exists**, even empty (`# Who I'm thinking with` + an `(empty …)` marker), so the always-present page is literally always present; and a textless turn (Otis ending with only tool calls) is now handled per context: the seam returns the model's actual text (honest, may be empty), the **global default** is a neutral no-text notice, and **only the meet-Otis close** substitutes **"Let's go on, then."** (both English-only for now — tracked in `internationalisation.md` Open). Normalised reserved-title matching **stays** (guards curly-apostrophe / casing drift in the model's tool calls). `tsc` clean, suite green (138).
2. **Build the location beat (`first_situation`).** Replace the placeholder (`first_situation_step.ts` still writes a stub `{ location: "example location", … }`) with the real **mood-select** flow (Beat 3 in `planning/new_user_onboarding.md`): mood image → Otis's concrete question → short conversation → `{ location, description }`. Reuses the meet-Otis conversation skeleton (tool loop, composer, wrap).
3. **Author the meet→situation seam.** Reframe Otis's meet-Otis close: today the script + `end_meeting` tool tell it to *farewell* ("the app carries them onward… another room"), which reads as a goodbye — but the next screen is another Otis beat. Turn it into a warm hand-off, tuned against how the situation beat opens. Both halves testable together.

**After that: the realm seam** (below), test reconciliation, arch-check #2.

**The seed fork is resolved (this session): the separate structured-output seed call is retired.** The reserved page is born at meet-Otis by Otis's own hand — the reserved page created empty at open, `notebook_*` tools handed over, the wrap (either party: the user's decline button or Otis's `end_meeting` tool) leads Otis's first whole-page write. One page mechanism end-to-end; the empty page is the floor if no write lands. Alongside it, a new cross-cutting decision: **every conversation with Otis persists in full, turn by turn, always** — Topics already do; out-of-Topic conversations get their own per-user record. The cascade is updated (data_and_storage, new_user_onboarding, prompt_composition, otis_notebook, roadmap M4/M5).

1. **Meet-Otis, live — BUILT, awaiting the user's first real run.** The per-user out-of-Topic `conversations` store (meet-Otis now, M5 situation-creation reuses it; `dump_conversations()` dev helper) · the live meet-otis step (own thin composer — the Topic prompt box is lifecycle-coupled; banter-light, no reveal gate; the wrap button sends its label as the user's closing message, then Continue) · onboarding records its **post-promotion step in session_state** and `initial_route` resumes it, so a reload no longer silently truncates onboarding (the wrap is a `wraps` marker on the closing turn, `wrapped` is set only once its reply lands). **Requires `tabula_rasa()`** — the DB stays version 1, so the new store only exists after a reset.
   **Onboarding flow & prose rework (this session):** the meet-Otis opening is now **authored interface copy** — Otis's self-introduction plus the one open **"who are you?"** — persisted as Otis's completed first turn (no model call for the greeting; EN/DE in the catalogs, the sit-down kickoff message localised with it); the composer shows **only on the user's turn** (hidden while loading, while Otis thinks, and after the wrap); the **welcome and "What this is" pages are unified** into the single "All the time in the world." page (the `explain` step removed; the config-hub re-read serves the same canonical page); `meet_otis.script.md` rewritten to the listening stance after the authored opening. Co-decisions recorded in `planning/new_user_onboarding.md` (+ cross-refs in `otis_notebook.md`, `prompt_composition.md`).
   **First live-testing round folded back in:** the opening now ends on the bare "who are you?" (the hint list implied answers "count" — dropped); the user-side wrap button is **"I'd rather not say at the moment."** (label sent verbatim as the closing message); Otis ends the meeting itself via the new **`end_meeting` tool**, called in the same turn as the page-write and farewell — fixes the observed drift past its own goodbye into Topic-thinking ("what's on your mind?"); `otis/notebook_stance.md` now excludes app matters (above all the interface language — `language_hint` covers it) from the notebook.
   **Second testing round folded back in:** whose-turn clarity is complete — Otis's previous reply leaves the screen while it thinks (only the status line speaks); the decline button shows **only under the opening question**; the script makes **one round of gathering the default** (close right after the first answer — write page → `end_meeting` → farewell — unless the user plainly wants to keep talking). The user hand-tuned `notebook_stance.md` (one-reserved-page framing, language-note rule). The authored texts remain **drafts to iterate in-app**.
   **Naming: resolved (this session).** "home page" stays retired; the interim "special page" wording is replaced everywhere by **reserved page** (`reserved_page`, `notebook_reserved_page_title`, `is_reserved_page_title`) + **dynamic** for every other page, content named by the title `Who I'm thinking with`. Only the app's actual Home keeps the "home page" name; `archive/` and `anthropic_experiments/` were left untouched as history.
2. **Realm seam.** Reuses the proven loop: add the assembler realm slot, the `read_realm` tool, and compose the authored realms.

Close with **test reconciliation**, then **arch-check #2** (worth an adversarial multi-agent review of the notebook diff first). The user tests continuously; the notebook itself only becomes really testable once the pieces (seed, meet-Otis, onboarding) are assembled.

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- HandOver protocol — `HandOver_protocol.md`
