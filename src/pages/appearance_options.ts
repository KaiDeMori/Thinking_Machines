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

export function visual_representation_label(id: string, none_label: string): string {
  return visual_representations.find((representation) => representation.id === id)?.display_label ?? none_label;
}
