# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

- Stage: **the flow correction (FC1–FC5) is coded in.** The walking skeleton (M1) now runs
  through the corrected journey from `planning/application_flow.md`. The planning cascade in
  `planning/` remains the source of truth; start at `planning/AGENTS.md`.
- Build order: **walking skeleton → flow correction → author the persona**. Soki's persona is
  still **pure markdown** (`soki/*.md`, loaded `?raw`, composed by a pure assembler) and stays its
  own later milestone. See `planning/roadmap_and_milestones.md`.
- `tsc`, `npm test` (30 tests), and `npm run build` are all green.

## Flow correction — what landed

- **Router:** in-memory `src/app_router.ts` (no URLs/hash) swaps one page into `#app`;
  `src/initial_route.ts` decides the open-app route. Pages take `(mount_point, navigate)` and
  never import one another.
- **Home hub** (`src/pages/home_page.ts`): per-user shelf of previous Topics (each shows only the
  **description** + the **ISO `created_at` datetime**), *Start new Topic*, *Configuration*,
  *Continue* (click a Topic → sets the pointer).
- **Active-Topic pointer** (localStorage, in `topic_store.ts`): zero or one; set on start/continue,
  cleared by *Back to Home* — the only exit from a Topic. `read_active_topic()` resolves it.
- **Topic shape** (`Stored_topic`): `topic_id`, `user_id`, `intent_id` (the original intent = the
  chosen question button), `description` (placeholder `"example description"`), `created_at`
  (full ISO incl. seconds), `turns`. No DB migration — storage is wiped for testing; IndexedDB is
  at version 2 (`src/storage/indexed_db.ts`, stores `topics` + `user_profiles`).
- **Topic-start lifecycle** (`topic_start_page.ts` + `topic_session.ts` + `prompt_box.ts`): a
  question click creates the Topic **in memory**; the first autosave persists **Topic + draft +
  pointer** together; Send persists the turn and clears the draft.
- **Conversation** (`conversation_page.ts`): only the **latest** Soki reply, `← N / M →` flip nav
  (prompt box hidden on history), **DOMPurify**-sanitized markdown, resume of an interrupted turn.
- **Config hub / Users / per-user data:** `config_hub_page.ts` → Users / Technical config /
  Re-read intro; `users_page.ts` switch/create; `create_user_page.ts` nickname → onboarding.
  Users + the per-user profile (`user_store.ts` localStorage; `user_profile_store.ts` IndexedDB)
  namespace Topics and the character sheet per user.
- **Onboarding skeleton** (`src/pages/onboarding/*`): language → theme → visual_representation →
  welcome → explain → meet_soki → first_situation → Home. Verbatim copy from
  `planning/phrases_and_wording.md` on the first three; placeholders elsewhere. Seams wired:
  `language_hint` (→ assembler via `soki_user_context.ts`), and **stub, no-API** writes of a
  placeholder character sheet (meet_soki) and a placeholder `user_situation` (first_situation).
- **Removed noise:** dead `topic_turn_store.ts`, the unused `last_intent_id`, the old
  echo/emoji transcript, stopgap comments; HTML trimmed to `#app` + the module script; **no CSS**.

## Next step

- **Manual end-to-end check** (not yet done — you run the server): wipe storage → technical config
  with a real key → create a user → walk onboarding to Home → start a Topic → type, wait for
  autosave, **reload** to confirm resume with the draft intact → Send → see only the latest reply
  (sanitized) → flip `← N / M →` → *Back to Home* → see the Topic on the shelf (description +
  datetime) → *Continue* → create a second user and confirm a separate shelf/profile.
- After that passes, **M2 — author the persona** (`soki/*.md`): content only, runs inside the
  corrected flow. See `planning/roadmap_and_milestones.md`.
