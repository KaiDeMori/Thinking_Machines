import { read_effective_current_user } from "../storage/user_store";

/** Every built theme, in the order the appearance controls offer them: grouped by polarity, the pure variant beside its softer sibling. */
export const theme_ids = ["light", "black_on_white", "dark", "white_on_black", "pastel"] as const;

export type Theme_id = (typeof theme_ids)[number];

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
