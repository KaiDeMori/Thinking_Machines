# M3 — to be done (deferred polish)

M3 (the experience layer) is built and verified; these are the polish items we deliberately **moved out** so M4 could start. This is a **backlog, not a milestone** — pull from it whenever the moment is right. See [roadmap_and_milestones.md](roadmap_and_milestones.md). Ideas also collect in the repo-root `notes.md`.

## Themes

- **Three new themes, added in one go:**
  - **minimal black-on-white** (positive-bias) — true white `#FFF`, true black `#000`.
  - **minimal white-on-black** (negative-bias) — true black `#000`, true white `#FFF`.
  - **ancient** — currently named only in a code comment and falling back to the default; build it for real.
  - The two minimal ones are intended to be the **first** options in the list.
- Themes are chosen on the **shared appearance step** (already built — it hosts the fonts and size too, with a live preview and an **OK** to continue, identical in onboarding and Config → Appearance); the new themes slot into that existing chooser.

## Visual representation

- **Show the mugshots in the selection UI.** Each visual representation has a prepared picker image (`public/visual_representations/{soki,hypa}/visual_representation_picker.avif`), but the selection step renders **text buttons only** right now. Show the image above each button (onboarding step and the Appearance page).
  - When this lands, extend the warmer to preload the picker images too: today `preload_representation_scenes` (and the first-run preload) deliberately skip `visual_representation_picker` because nothing renders it. See [technology.md](technology.md) (fonts & asset preloading).

## Thinking visuals

- **Tune the authored copy** that drives the visuals — `src/thinking_visuals/prompts/*.md` (the salient-words instruction and the away invitation). Hand-tuned, by feel.
- **Away personalization** (location + notebook, via the quick Haiku call) stays a static invitation until its data lands with the notebook / `user_situation` (M4 / M5). The architecture is ready for it.

## i18n

- **German authored prose** native-speaker review — the onboarding intro/welcome copy, the whimsical theme/greeting labels, and the four Topic-start intent questions are a first-pass draft. Continuous craft, not a gate.
