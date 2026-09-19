import { active_locale_id } from "./current_UI_strings";
import type { Locale_id } from "./locale";

/** The BCP 47 language tag the document root carries for each locale, so the browser and assistive technology know the interface language. */
const language_tags: Record<Locale_id, string> = {
  english: "en",
  deutsch: "de",
  espanol: "es",
};

export function language_tag_for_locale(locale_id: Locale_id): string {
  return language_tags[locale_id];
}

export function apply_current_user_document_language(): void {
  document.documentElement.lang = language_tag_for_locale(active_locale_id());
}
