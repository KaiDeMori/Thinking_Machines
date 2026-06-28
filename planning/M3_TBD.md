# M3 — to be done (deferred polish)

M3 (the experience layer) is built and verified; these are the polish items we deliberately **moved out** so M4 could start. This is a **backlog, not a milestone** — pull from it whenever the moment is right. See [roadmap_and_milestones.md](roadmap_and_milestones.md). Ideas also collect in the repo-root `notes.md`.

## Themes

- **Three new themes, added in one go:**
  - **minimal black-on-white** (positive-bias) — true white `#FFF`, true black `#000`.
  - **minimal white-on-black** (negative-bias) — true black `#000`, true white `#FFF`.
  - **ancient** — currently named only in a code comment and falling back to the default; build it for real.
  - The two minimal ones are intended to be the **first** options in the list.
- **Theme preview before continuing.** On selecting a theme in onboarding, show a **preview** of it, with a simple **"OK"** to continue to the next step.

## Visual representation

- **Show the mugshots in the selection UI.** Each visual representation has a prepared picker image (`public/visual_representations/{soki,hypa}/visual_representation_picker.avif`), but the selection step renders **text buttons only** right now. Show the image above each button (onboarding step and the Appearance page).

## Thinking visuals

- **Tune the authored copy** that drives the visuals — `src/thinking_visuals/prompts/*.md` (the salient-words instruction and the away invitation). Hand-tuned, by feel.
- **Away personalization** (location + notebook, via the quick Haiku call) stays a static invitation until its data lands with the notebook / `user_situation` (M4 / M5). The architecture is ready for it.

## i18n

- **German authored prose** native-speaker review — the onboarding intro/welcome copy, the whimsical theme/greeting labels, and the four Topic-start intent questions are a first-pass draft. Continuous craft, not a gate.
