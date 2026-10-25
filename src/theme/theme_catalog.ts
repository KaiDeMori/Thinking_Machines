/** The built themes as the appearance controls offer them, one line per family: the plain themes, the pastel themes, the pure themes. Where a line pairs opposite polarities, the positive one comes first. */
export const theme_option_lines = [
  ["light", "dark"],
  ["pastel_rose", "pastel_bleu"],
  ["black_on_white", "white_on_black"],
  ["high_contrast"]
] as const;

export type Theme_id = (typeof theme_option_lines)[number][number];

export const theme_ids: readonly Theme_id[] = theme_option_lines.flat();

export const default_theme_id: Theme_id = "light";

export function resolve_theme_id(stored_theme: string): Theme_id | undefined {
  return is_theme_id(stored_theme) ? stored_theme : undefined;
}

function is_theme_id(candidate: string): candidate is Theme_id {
  return (theme_ids as readonly string[]).includes(candidate);
}
