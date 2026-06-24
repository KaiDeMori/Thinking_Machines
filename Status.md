# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

- Stage: **the walking skeleton is wired end-to-end.** The planning cascade in `planning/`
  is still the source of truth; start at `planning/AGENTS.md`.
- Foundation settled: build order is **walking skeleton + evals first** (see
  `planning/roadmap_and_milestones.md`), two-layer testing (see `planning/testing_strategy.md`).
- Verified earlier: a static browser page can call the Anthropic API directly, via vanilla
  `fetch` and via the official SDK (`anthropic_experiments/`).
- **M0 — skeleton stands up: DONE.** Vite + TypeScript + Vitest; the technical-config page
  collects/tests/persists an API key through the SDK seam (`src/anthropic/`).
- **M1 — Walking skeleton: code is in.** The vertical thread exists through every layer:
  - **Assembler interface settled** (`planning/prompt_composition.md` → "The assembler
    interface") and implemented as two pure functions in `src/soki/soki_prompt_assembler.ts`
    — `assemble_soki_system_prompt` (composes character → intent → user_context → activity)
    and `assemble_soki_prompt` (→ Anthropic `MessageCreateParamsNonStreaming`). This is the
    seam the eval harness will also build against.
  - `src/soki/soki_prose_layers.ts` loads the `soki/*.md` layers via Vite `?raw` and holds
    the four-intent registry (id + question label + layer).
  - The call seam gained `request_soki_reply` (`src/anthropic/anthropic_client_seam.ts`),
    reusing the connection interpreter for failure handling.
  - `src/storage/topic_turn_store.ts` persists turns in IndexedDB (one implicit Topic for
    now); `src/pages/session_page.ts` is the bare session UI (pick a question → type →
    send → reply shown, replayed on load), routed from `src/main.ts` (config page until a
    key is stored, then the session page).
  - `npm test` is green (16 tests); `npm run build` typechecks and bundles (the SDK
    `node:fs`/`node:path` externalization warnings are the known-benign ones from M0).
  - **One manual check remains** to close M1: `npm run dev`, configure a real key, pick a
    question, send a prompt, confirm Soki's reply appears **and survives a page reload**.

## Next step

- **Close M1:** run the manual end-to-end check above. If a turn survives a reload, M1 is
  done; capture anything surprising here.
- **Then M2 — the eval harness:** scenario scripts + LLM-judge rubrics scoring persona
  behaviors on Haiku, emitting a scorecard and supporting A/B of two persona files on the
  same scenarios. It builds against the now-settled assembler seam. See
  `planning/testing_strategy.md` and `planning/roadmap_and_milestones.md` (M2).

## Open threads (not blocking)

- The session page replays the full conversation each turn (1BFC) but uses the currently
  selected intent for the system prompt regardless of which question earlier turns used —
  fine for the single-Topic skeleton; revisit when the Topic shelf and per-Topic intent land.
