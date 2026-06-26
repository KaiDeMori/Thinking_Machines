// The theme and visual-representation choices, shared by new-user onboarding and the per-user
// Appearance settings in configuration so there is a single source of truth. The first theme is the
// pre-selected default. The visual-representation labels come from the catalog that owns the
// served-image paths (see src/visual_representation/), with the explicit "no representation" choice
// offered last, so the buttons and the images never drift.

import {
  no_visual_representation_label,
  visual_representations,
} from "../visual_representation/visual_representation_catalog";

export const theme_options = [
  "light (positive-bias)",
  "dark (positive-bias)",
  "pastel (cute-bias 😊)",
] as const;

export const visual_representation_options = [
  ...visual_representations.map((representation) => representation.display_label),
  no_visual_representation_label,
];
