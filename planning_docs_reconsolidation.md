# Planning docs reconsolidation — findings

Scope: `planning/**` + `Status.md` + `roadmap_and_milestones.md`, checked against `src/`. Code is ground truth. No edits made. Incorporates the user's clarifications; dismissed items are recorded in section 4 so they are not re-raised.

## 1. Contradictions

1. **IndexedDB version and store count.** `platform/data_and_storage.md` states "version 1" and four stores (`topics`, `notebooks`, `person_information`, `conversations`). Code (`src/storage/indexed_db.ts`): `database_version = 1`, five stores — adds `custom_styles`. Target: only version 1 need ever exist (pre-alpha resets storage freely, no migration). Fix both sides — revert the code bump so all five stores are created at version 1, and add `custom_styles` to the doc's store list.

2. **`fractal_clouds` integration status.** `experience/thinking_visuals.md` ("The worlds"): "Experiments complete; integration pending." Done. It is registered in `thinking_visual_catalog.ts` with `panels/fractal_clouds_controls.ts` and `thumbnail/fractal_clouds_thumbnail.ts`. Rewrite as built.

3. **`clouds_in_the_sky` engine location — inverted.** `experience/thinking_visuals.md`: modes engine is "today in `clouds_in_the_sky_enhanced.ts`" and "`clouds_in_the_sky.ts` is a placeholder." Reversed: the catalog imports `create_clouds_in_the_sky` from `visuals/clouds_in_the_sky.ts` (full modes engine); `clouds_in_the_sky_enhanced.ts` is unused outside `src/dev/lab/`.

4. **Visual-worlds slice 1 status.** `roadmap_and_milestones.md` "Forward" still lists slice 1 as "Largely built … Remaining to close the slice: custom styles … and the real per-style shelf images." Nothing is outstanding — per `Status.md`, custom styles and per-style emblems are both done and slice 1 is closed. The roadmap is simply stale: the bullet was never moved from Forward to Done.

5. **Third cloud world `fractal_clouds_WebGL`.** New world; the previous agent botched the docs update. In code it is a full production world alongside the SVG `fractal_clouds`: both sit in `thinking_visual_catalog.ts` (the single production list — no dev/shipped gating), each with its own `shipped_*_styles()`, shelf cluster (`thinking_visual_shelf.ts`), panel, thumbnail, and custom-style support. So three cloud worlds ship today, not two. Only `platform/technology.md` (CSS domains) names WebGL; `experience/thinking_visuals.md`, roadmap, and `Status.md` describe two. Reconcile the whole set to three. (Whether both fractal worlds stay long-term is a product call not visible in code.)

## 2. Missing docs — need complete rewrite

1. **`experience/cloud_worlds_consolidation.md`** — moved to archive (was bad and stale); the file is gone from `planning/`. Referenced by `INDEX.md`, `Status.md` (×2), `roadmap_and_milestones.md`, `experience/thinking_visuals.md` (×2), `platform/technology.md` — all pointers dangle. Write a fresh consolidation doc and repoint every reference.

2. **`experience/custom_styles_plan.md`** — same as (1): archived, stale, gone. Referenced by `Status.md` (×2) and `experience/thinking_visuals.md` (×2). Rewrite fresh and repoint.

3. **`fractal_clouds_WebGL` design/status doc** — none exists. Nothing records what it is or why two fractal-cloud worlds coexist (both currently ship — §1.5). Write it. (Git history: `fractal_clouds_WebGL.md` added then removed; `fractal_clouds_gl_world_plan.md` and `fractal_clouds_rendering.md` deleted.)

## 3. Obsolete — rewrite

1. **`experience/thinking_visuals.md`** — "The worlds" is stale on `fractal_clouds` (§1.2) and `clouds_in_the_sky` (§1.3) and silent on `fractal_clouds_WebGL` (§1.5); "The shelf" lists only 7 shipped buttons with no WebGL entry; the glossary's "Settings — … (today `Cloud_mode`)" is wrong — there is no `Cloud_mode` type, and the three worlds now carry distinct settings types (`Clouds_in_the_sky_settings`, `Fractal_clouds_settings`, `Fractal_clouds_WebGL_settings`). Rewrite against the catalog.

2. **`Status.md`** — predates the `fractal_clouds_WebGL` work; frames two cloud worlds and custom-styles as the frontier; its two pointers to the archived consolidation/custom-styles docs are dead. Refresh.

3. **`roadmap_and_milestones.md`** — move the "Forward" slice-1 bullet to Done (§1.4), reconcile with `Status.md`, and drop the dead `cloud_worlds_consolidation.md` pointer.

## 4. Intentional — leave alone (do not re-raise)

- `INDEX.md` omitting `planning/prose/` (`Philosophy.md`, `Why_is_Otis.md`) and `misc/Issues.md` is deliberate. Nothing must reference those files.
- `prose/Why_is_Otis.md` → `foundations/*` paths are intentional.
- `prose/Philosophy.md` → `documents.md` — already removed.
- `misc/Issues.md` empty — keep as-is.
