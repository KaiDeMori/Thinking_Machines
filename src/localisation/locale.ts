// The interface language resolves to one of a small, fixed set of stable ids. Onboarding may
// store either a stable id or one of the older display labels ("english" / "deutsch"), and a
// regional tag ("en-US") should resolve too, so resolution normalises and matches on prefix —
// the same store-a-label, resolve-at-use-site pattern as the theme (see theme_application.ts
// and planning/internationalisation.md). Anything unset or unrecognised falls back to default.
export type Locale_id = "en" | "de";

const default_locale_id: Locale_id = "en";

export function resolve_locale_id(stored_language: string | null): Locale_id {
  const normalised = (stored_language ?? "").trim().toLowerCase();
  if (normalised.startsWith("de")) return "de";
  if (normalised.startsWith("en")) return "en";
  return default_locale_id;
}
