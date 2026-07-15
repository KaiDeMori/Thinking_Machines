# Planning docs reconsolidation — findings

Scope: `planning/**` + `Status.md` + `roadmap_and_milestones.md`, checked against `src/`. Code is ground truth. No edits made.

## 1. Inconsistencies / contradictions

1. **IndexedDB version and store count.** `platform/data_and_storage.md` states "version 1" and lists four stores (`topics`, `notebooks`, `person_information`, `conversations`). Code (`src/storage/indexed_db.ts`): `database_version = 2`, five stores — adds `custom_styles`. Doc wrong on both.

Only db version that must exist is 1.

2. **`fractal_clouds` integration status.** `experience/thinking_visuals.md` ("The worlds"): "Experiments complete; integration pending; its settings vocabulary is defined during integration." Code: `fractal_clouds` is registered in `thinking_visual_catalog.ts`, has `panels/fractal_clouds_controls.ts` and `thumbnail/fractal_clouds_thumbnail.ts`. Already integrated. Also contradicts `Status.md`/roadmap, which treat it as built.

its done.

3. **`clouds_in_the_sky` engine location — inverted.** `experience/thinking_visuals.md`: modes engine is "today in `clouds_in_the_sky_enhanced.ts`" and "`clouds_in_the_sky.ts` is a placeholder, removed when this world lands." Code: catalog imports `create_clouds_in_the_sky` from `visuals/clouds_in_the_sky.ts` (full modes engine, imports panels/meadow/custom-style controller). `clouds_in_the_sky_enhanced.ts` is not imported outside `src/dev/lab/`. Claim is reversed.

4. **Visual-worlds slice 1 status.** `roadmap_and_milestones.md` "Forward" lists slice 1 as "Largely built … Remaining to close the slice: custom styles … and the real per-style shelf images." `Status.md`: "This closes visual-worlds slice 1" (custom styles + per-style emblems done). Roadmap not advanced; slice 1 still under Forward, not Done.

what exactly is "not done"?

5. **Third cloud world `fractal_clouds_WebGL` undocumented across the set.** Code: registered in catalog (`create_fractal_clouds_WebGL`), with `panels/fractal_clouds_WebGL_controls.ts`, `visuals/fractal_cloud_gl_renderer.ts`, `visuals/fractal_cloud_population_engine.ts`. Only `platform/technology.md` (CSS domains) names it. `experience/thinking_visuals.md`, roadmap, and `Status.md` describe exactly two cloud worlds. Doc set disagrees with code and with itself.

yes, it is new and the previous agent botched the docs update.

## 2. Missing / incomplete

1. **`experience/cloud_worlds_consolidation.md` does not exist.** Referenced by `INDEX.md`, `Status.md` (×2), `roadmap_and_milestones.md`, `experience/thinking_visuals.md` (×2), `platform/technology.md`. All "decisions: cloud_worlds_consolidation.md" pointers dangle. This was the primary working/decisions doc for the visual-worlds build.

moved to archive. was bad and stale. needs complete re-write.

2. **`experience/custom_styles_plan.md` does not exist.** Referenced by `Status.md` (×2) and `experience/thinking_visuals.md` (×2). The custom-styles build has no surviving doc.

same as 1.

3. **`fractal_clouds_WebGL` has no design/status doc.** Nothing records what it is, why two fractal-cloud worlds coexist, or which is the shipped one. (Git: `fractal_clouds_WebGL.md` was added then removed; `fractal_clouds_gl_world_plan.md` and `fractal_clouds_rendering.md` were deleted.)

also re-write.

4. **`INDEX.md` is incomplete.** It states "this file is the only index," yet omits `planning/prose/` (`Philosophy.md`, `Why_is_Otis.md`) and `misc/Issues.md`. These are unreachable from the map.

That is intentional and **must be kept**. **nothing** must reference those files!

5. **`fractal_clouds` settings vocabulary undocumented.** `thinking_visuals.md` defers it to "during integration"; integration is done (`panels/fractal_clouds_controls.ts`) but no doc describes the fields. The glossary's "Settings … (today `Cloud_mode`)" ignores the fractal worlds' own settings shape.

What?!

## 3. Obsolete — rewrite or remove

1. **`misc/Issues.md`** — empty (0 bytes), not in INDEX. Remove or populate.

Keep. you will find ways so i have to fill it again 😉

2. **`experience/thinking_visuals.md` "The worlds" section** — stale on `fractal_clouds` (§1.2), `clouds_in_the_sky` (§1.3), and silent on `fractal_clouds_WebGL` (§1.5). "The shelf" also lists only 7 shipped buttons with no WebGL entry. Rewrite against catalog.

3. **`prose/Philosophy.md` → `documents.md`** — no such file exists anywhere. Intended target is the "Documents intake" section of `platform/model_providers.md`. Broken reference.

already removed

4. **`prose/Why_is_Otis.md` → `foundations/*`** — `agent_design_research_findings.md`, `claude_character.md`, `claude_character_interview.md` are referenced without path; they now live under `archive/foundations/` (archive is out of scope per CLAUDE.md). Paths stale.

do not change. Intentional.

5. **`Status.md`** — predates the `fractal_clouds_WebGL` work (git: GL renderer + population engine committed after); still frames two cloud worlds and custom-styles as the frontier. Its two pointers to the missing consolidation/custom-styles docs are dead. Refresh.

6. **`roadmap_and_milestones.md` "Forward" slice-1 bullet** — obsolete once slice 1 is closed (§1.4). Move to Done and reconcile with `Status.md`; drop the dead `cloud_worlds_consolidation.md` pointer.
