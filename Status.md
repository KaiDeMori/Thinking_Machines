# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

- Stage: **the walking skeleton stands (M1 code is in) and the flow has just been re-planned.**
  The planning cascade in `planning/` is the source of truth; start at `planning/AGENTS.md`, and
  read the revised journey in `planning/application_flow.md`.
- Build order is now **walking skeleton → flow correction → author the persona**. Soki's persona
  is **pure markdown** (`soki/*.md`, loaded `?raw` and composed by a pure assembler), so authoring
  it stays its own later milestone — decoupled from the architecture. See
  `planning/roadmap_and_milestones.md`.
- **M0 — DONE.** Vite + TypeScript + Vitest; the technical-config page collects/tests/persists an
  API key through the SDK seam (`src/anthropic/`).
- **M1 — Walking skeleton: code is in.** The vertical thread runs through every layer:
  - Pure assembler `assemble_soki_system_prompt` / `assemble_soki_prompt`
    (`src/soki/soki_prompt_assembler.ts`); prose layers loaded `?raw`
    (`src/soki/soki_prose_layers.ts`); call seam `request_soki_reply`
    (`src/anthropic/anthropic_client_seam.ts`).
  - `src/storage/topic_store.ts` persists Topics + turns (IndexedDB) and the draft (localStorage).
    `src/pages/topic_start_page.ts`, `src/pages/conversation_page.ts`, and the shared
    `src/pages/prompt_box.ts` form the bare loop; `src/main.ts` is the stopgap router.
  - **Dead code:** `src/storage/topic_turn_store.ts` is superseded by `topic_store.ts` and unused —
    FC1 deletes it.

## The plan changed — flow correction before the persona

We revised `planning/application_flow.md` substantially: **Home** as the hub, new-user
**onboarding**, a **config hub with Users**, the **active-Topic pointer** model, and a corrected
**Conversation** (latest reply only, `← N/M →` flip navigation, DOMPurify sanitization). Today's
code covers only a sliver of that. So we inserted a **Flow correction** block (**FC1–FC5**) between
M1 and M2 in `planning/roadmap_and_milestones.md` — **pure architecture on stub markdown**; the
existing M2–M5 numbering is unchanged. Authoring Soki waits until after the bones are right.

## Next step

- **FC1 — Router + Home hub + active-Topic pointer.** Build a small real router and a Home page
  (previous Topics + config; *Start new Topic* / *Continue a Topic*); replace the
  `has_any_topics()` gate with an **active-Topic pointer** (zero or one — set on start/continue,
  cleared by *Back to Home*, the only exit from a Topic); delete the dead `topic_turn_store.ts`.
  Full done-when is in `planning/roadmap_and_milestones.md` (Flow correction → FC1).
- Carry-over from M1: the manual end-to-end check (`npm run dev`, configure a real key, send a
  turn, confirm it survives a reload) is still worth doing — fold it into FC verification.
