import { read_current_user } from "../storage/user_store";
import { resolve_locale_id, type Locale_id } from "./locale";
import type { UI_strings } from "./UI_strings_contract";
import { UI_strings_english } from "./UI_strings_english";
import { UI_strings_deutsch } from "./UI_strings_deutsch";

export type { UI_strings } from "./UI_strings_contract";

const catalogs: Record<Locale_id, UI_strings> = {
  en: UI_strings_english,
  de: UI_strings_deutsch,
};

export function UI_strings_for_locale(locale_id: Locale_id): UI_strings {
  return catalogs[locale_id];
}

// The catalog for whoever is currently chosen, resolved on every call so it tracks the live
// language the same way the theme tracks the live theme. Pages read this at render time.
export function current_UI_strings(): UI_strings {
  return UI_strings_for_locale(resolve_locale_id(read_current_user()?.language ?? null));
}
