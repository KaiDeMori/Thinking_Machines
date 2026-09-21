import { read_effective_current_user } from "../storage/user_store";

/** The built themes as the appearance controls offer them, one line per family: the plain themes, the pastel themes, the pure themes. Where a line pairs opposite polarities, the positive one comes first. */
export const theme_option_lines = [
  ["light", "dark"],
  ["pastel_rose", "pastel_bleu"],
  ["black_on_white", "white_on_black"],
] as const;

export type Theme_id = (typeof theme_option_lines)[number][number];

export const theme_ids: readonly Theme_id[] = theme_option_lines.flat();

const default_theme_id: Theme_id = "light";

export function resolve_theme_id(stored_theme: string | null): Theme_id {
  return stored_theme !== null && is_theme_id(stored_theme) ? stored_theme : default_theme_id;
}

function is_theme_id(candidate: string): candidate is Theme_id {
  return (theme_ids as readonly string[]).includes(candidate);
}

export function apply_current_user_theme(): void {
  const effective_user = read_effective_current_user();
  document.documentElement.dataset.theme = resolve_theme_id(effective_user?.theme ?? null);
}
