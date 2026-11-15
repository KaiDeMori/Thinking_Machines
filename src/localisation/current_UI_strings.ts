import { is_language_stored, read_language } from "../storage/preference_store";
import { read_first_startup_language } from "../storage/technical_config_storage";
import { default_locale_id, type Locale_id } from "./locale";
import type { UI_strings } from "./UI_strings_contract";
import { UI_strings_english } from "./UI_strings_english";
import { UI_strings_deutsch } from "./UI_strings_deutsch";
import { UI_strings_espanol } from "./UI_strings_espanol";
import { UI_strings_italiano } from "./UI_strings_italiano";

export type { UI_strings } from "./UI_strings_contract";

const catalogs: Record<Locale_id, UI_strings> = {
  english: UI_strings_english,
  deutsch: UI_strings_deutsch,
  espanol: UI_strings_espanol,
  italiano: UI_strings_italiano,
};

export function UI_strings_for_locale(locale_id: Locale_id): UI_strings {
  return catalogs[locale_id];
}

// The one place the interface language resolves: the language preference while one is stored, else the per-install language of the first startup, else English. Nothing else is tried.
export function active_locale_id(): Locale_id {
  if (is_language_stored()) return read_language();
  return read_first_startup_language() ?? default_locale_id;
}

export function current_UI_strings(): UI_strings {
  return UI_strings_for_locale(active_locale_id());
}
