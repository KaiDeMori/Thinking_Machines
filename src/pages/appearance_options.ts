// The theme and visual-representation choices, shared by new-user onboarding and the per-user
// Appearance settings in configuration so there is a single source of truth. These are locked
// display labels (see planning/phrases_and_wording.md); the first theme is the pre-selected
// default. Visual representations are recorded but not applied yet (the images are out of
// scope) — "None" is the deliberate no-avatar choice, kept here so it is never forgotten.

export const theme_options = [
  "light (positive-bias)",
  "dark (positive-bias)",
  "pastel (cute-bias 😊)",
] as const;

export const visual_representation_options = [
  "Soki classic",
  "None (no visual representation)",
] as const;
