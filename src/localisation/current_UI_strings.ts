import { read_effective_current_user } from "../storage/user_store";
import { resolve_locale_id, type Locale_id } from "./locale";
import type { UI_strings } from "./UI_strings_contract";
import { UI_strings_english } from "./UI_strings_english";
import { UI_strings_deutsch } from "./UI_strings_deutsch";

export type { UI_strings } from "./UI_strings_contract";

const catalogs: Record<Locale_id, UI_strings> = {
  english: UI_strings_english,
  deutsch: UI_strings_deutsch,
};

export function UI_strings_for_locale(locale_id: Locale_id): UI_strings {
  return catalogs[locale_id];
}

// The interface locale in force right now, taken from the user the interface is presenting: the
// in-progress onboarding user while a new-user flow runs, otherwise the chosen user. A new user's
// language pick therefore takes effect immediately and without disturbing whoever is current.
export function active_locale_id(): Locale_id {
  return resolve_locale_id(read_effective_current_user()?.language ?? null);
}

// The catalog for the active locale, resolved on every call so it tracks the live language the same
// way the theme tracks the live theme. Pages read this at render time.
export function current_UI_strings(): UI_strings {
  return UI_strings_for_locale(active_locale_id());
}
