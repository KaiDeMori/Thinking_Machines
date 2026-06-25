# Renaming the entity: Soki → Otis

## What this is

A standalone migration plan for renaming the **entity** from **Soki** to **Otis**. It is deliberately apart from `Status.md`, the roadmap, and any milestone — a one-off, self-contained refactor with its own large blast radius. Resume the rename by reading this file.

## The decision, precisely

- The **entity** — *the precise way we use the model; no stated appearance* — is renamed **Soki → Otis**, everywhere, all the way down: prose, code, filenames, folders, identifiers, CSS, routes, env vars, storage keys, and build/IDE labels.
- **Soki** and **Hypa** are **visual representations**. Their names do **not** change. After this rename the token "Soki" denotes *only* a visual representation (a peer of Hypa) — never the entity.
- The single historical exception is `planning/Original_Session_Essence.md`, which keeps "Soki" as a record of how the entity was originally named.

## The governing principle: reclassify, don't replace

"Soki" today fuses two meanings into one token — the entity, and a visual representation. The rename's job is to **split** them. A blind find-replace cannot do this, because the boundary lives in the *meaning of each occurrence*, not in the characters. Every "Soki" is classified first — entity → Otis, visual-representation → leave — and only then edited.

Why this is correct and not cosmetic: the canon says the entity has *no stated appearance*, yet today a visual representation wears the entity's name — a direct contradiction. Renaming the entity to Otis is what lets "Soki" finally mean one unambiguous thing.

And the rename is sanctioned by the canon itself. `what_is_Soki.md` states the name is *a bare identificator — it could be a UUID; it carries no required meaning.* Swapping it changes nothing essential, and the same doc pre-authorises the change: *"change it with a reason… persuadable-with-its-reason applied one level up, to Soki's own design."* The collision is that reason.

## Locked decisions

1. **Depth — all the way down.** Folders `soki/`, `src/soki/`, `tests/soki/` → `otis/…`; every `soki_*` / `Soki_*` identifier; CSS, route, env, storage names; file names.
2. **Storage — no migration.** No DB version bump, no data migration. All local storage and the DB are cleared before the first run on the renamed code, so persisted keys (e.g. `soki_reply` → `otis_reply`) are renamed freely.
3. **Essence — retained as history.** `planning/Original_Session_Essence.md` keeps "Soki", with a one-line note added stating that the retention is deliberate.
4. **Asset character-sheet filenames — untouched.** `Soki_visual_character_sheet.png` and `Hypa_visual_character_sheet.png` stay exactly as written: a deliberate divergence, never read by code, capitalised because they are names.

## What stays "Soki" / "Hypa" — the protect-list

Anything matching these is **not** part of the rename. The final verification sweep treats this list as its allowlist.

- `assets/Soki/**` and `assets/Hypa/**` — every path and filename.
- The visual-representation option `"Soki classic"` in `src/pages/appearance_options.ts` — the token "Soki" stays. (Whether to also keep the word "classic" is a minor UX wording call, not part of this rename.)
- The asset-path reference `assets/Soki/images/` in `planning/new_user_onboarding.md` — the *path* stays; the entity references in that same sentence become Otis (see the worked example below).
- `planning/Original_Session_Essence.md` — historical references.
- `archive/**` — frozen design history; left exactly as written (decided — same status as the essence file).
- `planning/Otis_rename.md` — this plan; it documents the rename, so it refers to "Soki" by necessity.
- Git history and past commit messages — immutable, out of scope.

Everything else becomes **Otis**.

## Conventions the rename must preserve

Two rules taken from `what_is_Soki.md` itself, both load-bearing:

- **Capital vs lowercase.** Capital-initial **Otis** marks the *precise term* — the entity / stance — and is held firm. Lowercase `otis/` (the folder) and casual mentions are the loose references. This carries the existing *capital-S / lowercase-`soki`* convention over verbatim; only the letter changes.
- **The why-doc stays appearance-agnostic.** `what_is_Otis.md` must **not** name the visual representations (Soki, Hypa). The entity having *no stated appearance* is a load-bearing decision — its prose names no visual representation precisely so nothing can collide or go stale. Naming one inside the entity's own rationale would reintroduce the very collision this rename removes. The visual representations are named only where they belong: `assets/`, the appearance option, onboarding. The relationship (*Otis = entity; Soki / Hypa = visual representations*) is fixed **here, in this plan**, and is the lens for the prose pass — it is never injected into the why-doc.

## The tangle, worked once

One sentence in `planning/new_user_onboarding.md` shows why this is semantic and not mechanical. Today it reads, in effect: *"The white-beard figure gives Soki a face for the greeting (asset: `assets/Soki/images/`); its pose set can quietly track what Soki is doing."*

Three different things hide in it: the **Soki visual representation** (the thing that gives a face), the **entity** ("gives Soki a face" → Otis; "what Soki is doing" → Otis), and the **asset path** (`assets/Soki/` stays). A correct rewrite keeps the path, moves the entity references to Otis, and speaks of the *Soki visual representation* giving Otis a face. No regex can make these three calls.

## Rename surface

This is the orientation map. The execution pass still enumerates every occurrence exhaustively — this list does not replace the final sweep.

### Folders
- `soki/` → `otis/`
- `src/soki/` → `src/otis/`
- `tests/soki/` → `tests/otis/`

### Files (rename + content pass)
- `soki/Soki.md` → `otis/Otis.md`
- `soki/onboarding/meet_soki.script.md` → `otis/onboarding/meet_otis.script.md`
- `src/soki/soki_user_context.ts` → `src/otis/otis_user_context.ts`
- `src/soki/soki_prompt_assembler.ts` → `src/otis/otis_prompt_assembler.ts`
- `src/soki/soki_prose_layers.ts` → `src/otis/otis_prose_layers.ts`
- `tests/soki/soki_prompt_assembler.test.ts` → `tests/otis/otis_prompt_assembler.test.ts`
- `tests/soki/soki_user_context.test.ts` → `tests/otis/otis_user_context.test.ts`
- `src/pages/onboarding/meet_soki_step.ts` → `src/pages/onboarding/meet_otis_step.ts`
- `planning/what_is_Soki.md` → `planning/what_is_Otis.md`
- `planning/soki_notebook.md` → `planning/otis_notebook.md`
- The remaining files inside `soki/` (`intents/`, `realms/`, `activities/`, the READMEs, `onboarding/create_user_situation.script.md`) keep their own names but move under `otis/` and get the content pass.

### Code identifiers (entity → Otis)
Renamed reference-aware via the LSP where they are real symbols; found exhaustively by grep where they live inside strings.
- Types: `Soki_prose_layers`, `Soki_user_context`, `Soki_prompt_input`, `Soki_reply_outcome` → `Otis_*`
- Functions: `assemble_soki_system_prompt`, `assemble_soki_prompt`, `request_soki_reply`, `render_meet_soki_step`
- Variables / fields: `soki_character_layer`, `soki_primary_model_id`, `soki_testing_model_id`, `soki_model`, `soki_reply_max_tokens`, `soki_reply` (persisted turn field)
- CSS class: `.soki-reply`
- Route name: `"meet_soki"`
- Env vars: `SOKI_DEV_PORT`, `SOKI_DEV_URL`, `SOKI_CHROME`, `SOKI_CHROME_PROFILE`
- Surface labels: the `index.html` `<title>`, the `package.json` description, the `.vscode/tasks.json` and `launch.json` labels, and `scripts/build_and_launch.sh`

### Prose (semantic pass, no compile risk)
Every doc under `planning/` and the `otis/` prose tree, plus `CLAUDE.md`, `Status.md`, and the READMEs. Each "Soki" is classified in context. (Code comments and in-code copy were folded into Layer 2, since they carry no semantic ambiguity once `"Soki classic"` is protected.)

## Execution order — layers

1. **Translate the why-doc first.** Rewrite `planning/what_is_Soki.md` → `planning/what_is_Otis.md`: entity Soki → Otis throughout, preserving the capital/lowercase convention and the naming-meta passages (the *bare identificator* line, the capital-letter rule), and keeping it appearance-agnostic per the conventions above. This is the naming-meta-dense doc — the one place the prose reasons *about* the name — so it is translated with the most care and done first. It does not author the entity/visual-representation relationship (that lives in this plan); the rest of the prose pass resolves against the plan, not against this doc.
2. **Code + filenames.** Folder and file renames with import fixups; identifiers, route/CSS/storage strings, comments, and in-code copy all moved to Otis. **Gate: build and tests green** — this layer stands on its own, independent of the prose. (Done mechanically: with `"Soki classic"` the only protected token anywhere in code, a scoped token replace over `src/` + `tests/` + build/IDE config was safe; the `.md` prose *content* was left untouched for Layer 3.)
3. **Prose.** Per-document semantic rewrite. Entity → Otis; visual-representation names kept; the relationship made explicit where it helps. Each document may return both its rewrite and the list of every "Soki" it deliberately kept, so the boundary calls can be audited rather than re-read.
4. **Verify by exhaustion.** Build and tests green, then a case-insensitive sweep for "soki". Every survivor must be on the protect-list above; anything else is a missed entity reference.

## Branching

One dedicated branch for the whole change — e.g. `rename/soki-to-otis`. This is a single conceptual change whose layers are tightly interdependent; a partially-applied rename neither compiles nor reads consistently, so it must land as a coherent whole. Multiple branches would add rebase and merge overhead with no upside.

Stage the work as separate commits **by layer** (this plan → vocabulary → code + files → prose → verify) so each is reviewable on its own. The user makes every commit. This plan doc is the first commit on the branch and the baton for resuming across sessions.

## Status

- **Layer 1 — done.** `what_is_Soki.md` → `what_is_Otis.md`; original retired.
- **Layer 2 — done, green.** All code + config renamed (`soki/`→`otis/`, `src/`+`tests/` trees, identifiers, route `"meet_otis"`, CSS `.otis-reply`, storage `otis_reply`, `OTIS_*` env vars, `index.html`/`package.json`/`.vscode`). Protected `"Soki classic"` left intact.
- **Layer 3 — done, green.** All `.md` prose rewritten entity → Otis: the `otis/` prompt tree (`Otis.md`, the READMEs, `meet_otis.script.md`), every `planning/` doc, `CLAUDE.md`, `Status.md`, `anthropic_experiments/README.md`. Prose-only renames: `planning/soki_notebook.md`→`otis_notebook.md`, `meet_soki.script.md`→`meet_otis.script.md`. Two judgment calls: `technology.md` now reads "Otis's **visual representations**" (canon term, not "image variants"); `new_user_onboarding.md` keeps the `assets/Soki/images/` path while its entity references moved to Otis.
- **Layer 4 — verified.** `npm run build` green; **49/49 tests pass**; exhaustive case-insensitive `soki` sweep clean. Every surviving "soki" is allowlist-only: `assets/Soki|Hypa/**`, `"Soki classic"`, the `new_user_onboarding.md` asset path, `Original_Session_Essence.md`, `archive/The idea.md`, this plan, and git history.
- **Essence file:** kept frozen as history; added a one-line retention + path-translation note at the top instead of editing the body. **Open (user's call):** whether to update its *navigational* pointers (`what_is_Soki.md`, `soki_notebook.md`, …) to the new names, or leave the file fully frozen.
- **Rename complete.** Working tree is uncommitted, staged renames included, for the user to commit.
