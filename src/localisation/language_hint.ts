import type { Locale_id } from "./locale";

// The soft, model-facing hint that names the user's default reply language. It is derived from
// the resolved locale (not the UI catalog) because it is instruction text the model reads, not
// interface text the user reads, and it stays in English like the rest of Otis's instructions
// (see planning/internationalisation.md, planning/prompt_composition.md).
const language_hints: Record<Locale_id, string> = {
  english: "English",
  deutsch: "German",
};

export function language_hint_for_locale(locale_id: Locale_id): string {
  return language_hints[locale_id];
}
