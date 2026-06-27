// The theme and visual-representation choices, shared by new-user onboarding and the per-user
// Appearance settings in configuration so there is a single source of truth. Each choice is stored
// as a stable id and shown with a separately-localised label (see planning/internationalisation.md),
// so a label can be translated without changing what is stored or how it resolves. The first theme
// is the pre-selected default; the explicit "no representation" choice is offered last.

import type { Theme_id } from "../theme/theme_application";
import {
  no_visual_representation_id,
  visual_representations,
} from "../visual_representation/visual_representation_catalog";

export const theme_option_ids: readonly Theme_id[] = ["light", "dark", "pastel"];

export const visual_representation_option_ids: readonly string[] = [
  ...visual_representations.map((representation) => representation.id),
  no_visual_representation_id,
];

// The label shown for a visual-representation id: a representation's own proper name (a name, not
// translated), or the caller-supplied localised label for the no-representation choice.
export function visual_representation_label(id: string, none_label: string): string {
  return visual_representations.find((representation) => representation.id === id)?.display_label ?? none_label;
}
