// The visual representations a user can choose for Otis — a swappable face/scene set. Otis itself
// has no stated appearance (see planning/what_is_Otis.md); a representation is purely presentational
// and never enters the prompt. This list is the single source of truth: the onboarding and
// Appearance buttons read their labels here, and the served-image path is built from the id (which
// is also the folder name under assets/visual_representations/ and public/visual_representations/).
// "None" is the deliberate no-avatar choice and carries no scene images.

export interface Visual_representation {
  readonly id: string;
  readonly display_label: string;
  readonly has_scene_images: boolean;
}

export const visual_representations: readonly Visual_representation[] = [
  { id: "soki", display_label: "Soki", has_scene_images: true },
  { id: "hypa", display_label: "Hypa", has_scene_images: true },
  { id: "none", display_label: "None", has_scene_images: false },
];

// The choice is stored as the display label (as onboarding recorded it); this maps that label back
// to its representation. An absent or unrecognised label simply has no representation, which the
// caller renders as no image — there is no fabricated default.
export function resolve_visual_representation(stored_label: string | null): Visual_representation | undefined {
  return visual_representations.find((representation) => representation.display_label === stored_label);
}
