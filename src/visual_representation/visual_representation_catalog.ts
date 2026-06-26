// The visual representations a user can choose for Otis — a swappable face/scene set. Otis itself
// has no stated appearance (see planning/what_is_Otis.md); a representation is purely presentational
// and never enters the prompt. The catalog is the single source of truth: the onboarding and
// Appearance buttons read their labels here, and the served-image path is built from the id (which
// is also the folder name under assets/visual_representations/ and public/visual_representations/).
// A representation is a folder of scenes, so it always has its images — there is no per-entry flag.

export interface Visual_representation {
  readonly id: string;
  readonly display_label: string;
}

export const visual_representations: readonly Visual_representation[] = [
  { id: "soki", display_label: "Soki" },
  { id: "hypa", display_label: "Hypa" },
];

// Choosing no visual representation at all. It is offered as a choice and stored like any label,
// but it is not a representation, so it is deliberately absent from the catalog: it then resolves
// to nothing and the renderer shows no image, with no special-casing anywhere.
export const no_visual_representation_label = "None";

// Maps a stored display label back to its representation. A label that names no representation —
// None, an unset choice, or anything unrecognised — resolves to nothing, which the caller renders
// as no image. There is no fabricated default.
export function resolve_visual_representation(stored_label: string | null): Visual_representation | undefined {
  return visual_representations.find((representation) => representation.display_label === stored_label);
}
