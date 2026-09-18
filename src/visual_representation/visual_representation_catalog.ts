export interface Visual_representation {
  readonly id: string;
  readonly display_label: string;
}

export const visual_representations: readonly Visual_representation[] = [
  { id: "soki", display_label: "Soki" },
  { id: "hypa", display_label: "Hypa" },
  { id: "anacron", display_label: "Anacron" },
];

export const no_visual_representation_id = "none";

export function resolve_visual_representation(stored_value: string | null): Visual_representation | undefined {
  return visual_representations.find(
    (representation) => representation.id === stored_value || representation.display_label === stored_value,
  );
}
