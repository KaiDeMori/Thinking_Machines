import { read_effective_current_user } from "../storage/user_store";

export type Theme_id = "light" | "dark" | "pastel";

const default_theme_id: Theme_id = "light";

export function resolve_theme_id(stored_theme: string | null): Theme_id {
  const normalised = (stored_theme ?? "").trim().toLowerCase();
  if (normalised.startsWith("dark")) return "dark";
  if (normalised.startsWith("pastel")) return "pastel";
  return default_theme_id;
}

export function apply_current_user_theme(): void {
  const effective_user = read_effective_current_user();
  document.documentElement.dataset.theme = resolve_theme_id(effective_user?.theme ?? null);
}
