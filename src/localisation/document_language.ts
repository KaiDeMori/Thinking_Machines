import { active_locale_id } from "./current_UI_strings";
import { default_locale_id, type Locale_id } from "./locale";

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

/** Reads the language back from the document root, for a caller that has to work while the user records are unreadable; a tag that names no offered locale resolves to the default. */
export function locale_id_for_document_language(): Locale_id {
  const primary_subtag = document.documentElement.lang.split("-")[0]?.toLowerCase() ?? "";
  const match = (Object.entries(language_tags) as [Locale_id, string][]).find(([, tag]) => tag === primary_subtag);
  return match ? match[0] : default_locale_id;
}
