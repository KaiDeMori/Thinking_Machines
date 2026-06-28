// The interface language resolves to one of a small, fixed set of stable ids — the spelled-out
// language name in lowercase, never an abbreviation (see planning/internationalisation.md). The
// stored value is always one we wrote (an id chosen from the pickers below), so resolution only
// normalises case and surrounding whitespace and matches a known id; anything unset or unrecognised
// falls back to the default.
export type Locale_id = "english" | "deutsch";

const default_locale_id: Locale_id = "english";

// The supported locales offered by the language pickers, each shown by its own-language name (an
// endonym — never translated), in display order. One source of truth for the onboarding language
// step and the Appearance-page language selector.
export const locale_options: readonly { id: Locale_id; endonym: string }[] = [
  { id: "english", endonym: "English" },
  { id: "deutsch", endonym: "Deutsch" },
];

export function resolve_locale_id(stored_language: string | null): Locale_id {
  const normalised = (stored_language ?? "").trim().toLowerCase();
  const match = locale_options.find((option) => option.id === normalised);
  return match ? match.id : default_locale_id;
}
