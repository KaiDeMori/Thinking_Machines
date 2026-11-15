import type { Locale_id } from "./locale";

const language_hints: Record<Locale_id, string> = {
  english: "English",
  deutsch: "German",
  espanol: "Spanish (Spain)",
  italiano: "Italian",
};

export function language_hint_for_locale(locale_id: Locale_id): string {
  return language_hints[locale_id];
}
