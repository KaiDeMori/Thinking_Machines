import { read_language } from "../storage/preference_store";
import type { Locale_id } from "./locale";
import type { UI_strings } from "./UI_strings_contract";
import { UI_strings_english } from "./UI_strings_english";
import { UI_strings_deutsch } from "./UI_strings_deutsch";
import { UI_strings_espanol } from "./UI_strings_espanol";

export type { UI_strings } from "./UI_strings_contract";

const catalogs: Record<Locale_id, UI_strings> = {
  english: UI_strings_english,
  deutsch: UI_strings_deutsch,
  espanol: UI_strings_espanol,
};

export function UI_strings_for_locale(locale_id: Locale_id): UI_strings {
  return catalogs[locale_id];
}

export function active_locale_id(): Locale_id {
  return read_language();
}

export function current_UI_strings(): UI_strings {
  return UI_strings_for_locale(active_locale_id());
}
