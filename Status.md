# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`. Keep it lean — current state and the next step only.

## Where we are right now

**Through M4's notebook mechanism.** M0–M3, SQ1 (i18n), and SQ2 (font/asset preload) are complete and verified against code — `tsc` clean, full suite green, `npm run build` green. The app walks the whole journey end-to-end — onboarding → Home → Topic Start → the deferred-reveal wait → reveal — with draft autosave and crash-resume. It runs on **Haiku** during development (shipped target: Opus for Otis, Haiku for the auxiliary calls; the builder hand-picks models freely meanwhile).

**The Notebook is a live mechanism.** A per-user `notebooks` store, a tool-agnostic agentic tool loop in the seam, and the five `notebook_*` tools are wired into the live Topic turn. The **reserved page** `Who I'm thinking with` is born empty when the user meets Otis and written by Otis's own hand at the close. Every conversation with Otis persists in full — Topics, and the out-of-Topic `conversations` store.

**Meet-Otis is a live conversation.** Onboarding is **language → theme → name → one welcome / what-this-is page → meet Otis → Home**. Otis opens with an authored self-introduction and the one open "who are you?"; the model speaks from the user's first answer onward. Either party wraps — the user's decline button or Otis's `end_meeting` tool. The situation/location beat is scratched. The authored meet-Otis texts stay drafts to iterate in-app.

**This session was design, not code.** Four things settled:

- **Notebook page-model corrected** (in the planning docs + `notebook_stance.md`): the reserved page is the lean model of the *person* — who they are, how they think, and the **map of what they know across fields** (their level); a subject's *depth* accretes on its **own dynamic page**, read on demand. Subject pages are actively used now — the old "reserved page only for V1" is gone.
- **Realm/activity taxonomy fixed** (not yet in docs): a **realm** is a transient, prose-only stance Otis pulls itself via `read_realm`; an **activity** is an engine-backed mechanic (find-the-error, M5) in the existing activity slot. The "app-state realm / assembler realm slot" was dropped as a phantom.
- **Soundscapes = a thinking-time side-call** (not yet in docs): a parallel, read-only, topic-aware, own-model, web-enabled best-effort call fired by the soundscapes thinking-visual; look-every-time, taste persists via the human + main conversation; links open in a new tab.
- **"How about music?" topic** (not yet in docs): a fifth, subject-flavored topic button — the deliberate write-side that seeds music taste into the notebook; the soundscape side-call is the read-side.

## Next step

**Capture, then build.** First write this session's agreed designs into the planning docs — the realm/activity taxonomy fix (`read_realm`-only, no assembler realm slot; the M4 realm-seam bullet in the roadmap needs the same correction), the soundscapes side-call pattern, and the music topic (both still need a place in the roadmap). Then build the realm seam, now scoped to **`read_realm` + a small always-on realm map + composing the authored `otis/realms/*.md`** (currently never imported). Close with **test reconciliation**, then **arch-check #2** — the heavy one that closes the Notebook load-test.

Threads that are never gates: persona authoring (`otis/`) and translation tweaking are continuous craft.

## Pointers

- Roadmap & milestones — `planning/roadmap_and_milestones.md`
- Deferred M3 polish — `planning/M3_TBD.md`
- The map of the idea — `planning/AGENTS.md`
- Project history (archival) — `project_history.md`
- HandOver protocol — `HandOver_protocol.md`
