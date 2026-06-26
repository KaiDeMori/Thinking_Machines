// The theme and visual-representation choices, shared by new-user onboarding and the per-user
// Appearance settings in configuration so there is a single source of truth. The first theme is the pre-selected
// default. Each visual representation is a named avatar; "None" is the deliberate no-avatar
// choice, kept here so it is never forgotten. The selection is recorded now; the avatar images
// are wired in later.

export const theme_options = [
  "light (positive-bias)",
  "dark (positive-bias)",
  "pastel (cute-bias 😊)",
] as const;

export const visual_representation_options = [
  "Soki",
  "Hypa",
  "None",
] as const;
