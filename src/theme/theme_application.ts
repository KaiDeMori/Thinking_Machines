import { read_effective_current_user } from "../storage/user_store";

// The visual theme is recorded during onboarding as a display label. We resolve that label to a
// stable id and expose it as a data-attribute on the document root, where the stylesheet's
// per-theme custom properties key off it. The "ancient style" theme named in the onboarding
// copy is not built yet, so it is not resolvable here and falls back to the default.
export type Theme_id = "light" | "dark" | "pastel";

const default_theme_id: Theme_id = "light";

export function resolve_theme_id(stored_theme: string | null): Theme_id {
  const normalised = (stored_theme ?? "").trim().toLowerCase();
  if (normalised.startsWith("dark")) return "dark";
  if (normalised.startsWith("pastel")) return "pastel";
  return default_theme_id;
}

// Applies the chosen theme to the document root, from the user currently in focus — the in-progress
// onboarding user while a new-user flow runs, otherwise the chosen user. Called on every navigation
// so the theme always matches who the interface is presenting, including before any user exists,
// where it falls back to the default.
export function apply_current_user_theme(): void {
  const effective_user = read_effective_current_user();
  document.documentElement.dataset.theme = resolve_theme_id(effective_user?.theme ?? null);
}
