import {
  read_string_entry,
  read_unvaulted_JSON_entry,
  remove_entry,
  write_JSON_entry,
  write_string_entry,
} from "./seam/local_storage_seam";
import { expect_array, expect_non_empty_string, type Record_validator } from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";
import {
  default_library_sort,
  resolve_library_sort_direction,
  resolve_library_sort_key,
  type Library_sort,
  type Library_sort_direction,
  type Library_sort_key,
} from "../conversation_history/library_sort";
import { log_unrecognised_preference } from "../diagnostics/file_log";
import { default_speech_voice, resolve_speech_voice, type Speech_voice } from "../openai/openai_models";
import { authored_voice_tone_prompt } from "../read_aloud/voice_tone_prompt";
import {
  default_code_font_id,
  default_reading_font_id,
  default_size_id,
  resolve_code_font_id,
  resolve_reading_font_id,
  resolve_size_id,
} from "../fonts/font_catalog";
import { default_locale_id, resolve_locale_id, type Locale_id } from "../localisation/locale";
import { default_theme_id, resolve_theme_id, type Theme_id } from "../theme/theme_catalog";
import {
  no_visual_representation_id,
  resolve_visual_representation,
} from "../visual_representation/visual_representation_catalog";

// Each preference is its own entry, so a single entry is readable and editable in the devtools on its own, and one read returns exactly the value it needs.
export const language_storage_key: Prefixed_storage_identifier = "otis_dio_language";
export const theme_storage_key: Prefixed_storage_identifier = "otis_dio_theme";
export const visual_representation_storage_key: Prefixed_storage_identifier = "otis_dio_visual_representation";
export const reading_font_storage_key: Prefixed_storage_identifier = "otis_dio_reading_font";
export const code_font_storage_key: Prefixed_storage_identifier = "otis_dio_code_font";
export const font_size_storage_key: Prefixed_storage_identifier = "otis_dio_font_size";
export const blank_screen_color_storage_key: Prefixed_storage_identifier = "otis_dio_blank_screen_color";
export const wide_column_storage_key: Prefixed_storage_identifier = "otis_dio_wide_column";
export const prompt_box_maximized_storage_key: Prefixed_storage_identifier = "otis_dio_prompt_box_maximized";
export const expert_storage_key: Prefixed_storage_identifier = "otis_dio_expert";
export const cache_clock_face_storage_key: Prefixed_storage_identifier = "otis_dio_cache_clock_face";
export const expert_world_ids_storage_key: Prefixed_storage_identifier = "otis_dio_expert_world_ids";
export const library_sort_key_storage_key: Prefixed_storage_identifier = "otis_dio_library_sort_key";
export const library_sort_direction_storage_key: Prefixed_storage_identifier = "otis_dio_library_sort_direction";
export const unshelved_folded_storage_key: Prefixed_storage_identifier = "otis_dio_unshelved_folded";
export const voice_storage_key: Prefixed_storage_identifier = "otis_dio_voice";
export const voice_tone_prompt_storage_key: Prefixed_storage_identifier = "otis_dio_voice_tone_prompt";

export interface String_preference<Value extends string | boolean> {
  key: Prefixed_storage_identifier;
  resolve: (stored: string) => Value | undefined;
  default_value: Value;
}

const default_blank_screen_color = "#000000";

const language_preference: String_preference<Locale_id> = {
  key: language_storage_key,
  resolve: resolve_locale_id,
  default_value: default_locale_id,
};

const theme_preference: String_preference<Theme_id> = {
  key: theme_storage_key,
  resolve: resolve_theme_id,
  default_value: default_theme_id,
};

const visual_representation_preference: String_preference<string> = {
  key: visual_representation_storage_key,
  resolve: resolve_visual_representation_id,
  default_value: no_visual_representation_id,
};

const reading_font_preference: String_preference<string> = {
  key: reading_font_storage_key,
  resolve: resolve_reading_font_id,
  default_value: default_reading_font_id,
};

const code_font_preference: String_preference<string> = {
  key: code_font_storage_key,
  resolve: resolve_code_font_id,
  default_value: default_code_font_id,
};

const font_size_preference: String_preference<string> = {
  key: font_size_storage_key,
  resolve: resolve_size_id,
  default_value: default_size_id,
};

const blank_screen_color_preference: String_preference<string> = {
  key: blank_screen_color_storage_key,
  resolve: resolve_blank_screen_color,
  default_value: default_blank_screen_color,
};

const wide_column_preference: String_preference<boolean> = {
  key: wide_column_storage_key,
  resolve: resolve_boolean_preference,
  default_value: false,
};

const prompt_box_maximized_preference: String_preference<boolean> = {
  key: prompt_box_maximized_storage_key,
  resolve: resolve_boolean_preference,
  default_value: false,
};

// Expert: while it is on, the elements of the class `expert` are shown (`ui/expert.ts`).
const expert_preference: String_preference<boolean> = {
  key: expert_storage_key,
  resolve: resolve_boolean_preference,
  default_value: false,
};

// The face of the cache clock (`ui/cache_clock.ts`): the hourglass by default, the ring, or the minutes as text.
export type Cache_clock_face_id = "hourglass" | "ring" | "text";
export const cache_clock_face_ids: readonly Cache_clock_face_id[] = ["hourglass", "ring", "text"];

const cache_clock_face_preference: String_preference<Cache_clock_face_id> = {
  key: cache_clock_face_storage_key,
  resolve: (stored) => cache_clock_face_ids.find((id) => id === stored),
  default_value: "hourglass",
};

// "none" is a choice of its own, so it is recognised beside the representations' ids.
function resolve_visual_representation_id(stored: string): string | undefined {
  return stored === no_visual_representation_id ? stored : resolve_visual_representation(stored)?.id;
}

// The value format of the blank screen's <input type="color">: a lowercase hex colour of six digits.
function resolve_blank_screen_color(stored: string): string | undefined {
  return /^#[0-9a-f]{6}$/.test(stored) ? stored : undefined;
}

export function resolve_boolean_preference(stored: string): boolean | undefined {
  if (stored === "true") return true;
  if (stored === "false") return false;
  return undefined;
}

const unrecognised_preference_keys_logged = new Set<Prefixed_storage_identifier>();

// Answers the recognised value or the default, and never writes the default back. An absent entry is the state of a fresh install and logs nothing; a present entry the build does not recognise logs once per page load, because the reads run on every navigation and the browser log keeps only its most recent entries. Exported, because the technical configuration, the onboarding completion flag and the onboarding resume step read through it as well.
export function read_string_preference<Value extends string | boolean>(preference: String_preference<Value>): Value {
  const stored = read_string_entry({ key: preference.key });
  if (stored === null) return preference.default_value;
  const resolved = preference.resolve(stored);
  if (resolved !== undefined) return resolved;
  if (!unrecognised_preference_keys_logged.has(preference.key)) {
    unrecognised_preference_keys_logged.add(preference.key);
    log_unrecognised_preference({
      key: preference.key,
      stored_value: stored,
      default_value: String(preference.default_value),
    });
  }
  return preference.default_value;
}

function write_string_preference(key: Prefixed_storage_identifier, value: string | boolean): void {
  write_string_entry({ key, value: String(value) });
}

export function read_language(): Locale_id {
  return read_string_preference(language_preference);
}

export function write_language(language: string): void {
  write_string_preference(language_storage_key, language);
}

// Whether a language preference is stored, recognised or not: while one is, the interface language is the preference's read, and the per-install language is not consulted (`active_locale_id`).
export function is_language_stored(): boolean {
  return read_string_entry({ key: language_storage_key }) !== null;
}

export function read_theme(): Theme_id {
  return read_string_preference(theme_preference);
}

export function write_theme(theme: string): void {
  write_string_preference(theme_storage_key, theme);
}

export function read_visual_representation(): string {
  return read_string_preference(visual_representation_preference);
}

export function write_visual_representation(visual_representation: string): void {
  write_string_preference(visual_representation_storage_key, visual_representation);
}

export function read_reading_font(): string {
  return read_string_preference(reading_font_preference);
}

export function write_reading_font(reading_font: string): void {
  write_string_preference(reading_font_storage_key, reading_font);
}

export function read_code_font(): string {
  return read_string_preference(code_font_preference);
}

export function write_code_font(code_font: string): void {
  write_string_preference(code_font_storage_key, code_font);
}

export function read_font_size(): string {
  return read_string_preference(font_size_preference);
}

export function write_font_size(font_size: string): void {
  write_string_preference(font_size_storage_key, font_size);
}

export function read_blank_screen_color(): string {
  return read_string_preference(blank_screen_color_preference);
}

export function write_blank_screen_color(blank_screen_color: string): void {
  write_string_preference(blank_screen_color_storage_key, blank_screen_color);
}

export function read_wide_column(): boolean {
  return read_string_preference(wide_column_preference);
}

export function write_wide_column(wide_column: boolean): void {
  write_string_preference(wide_column_storage_key, wide_column);
}

export function read_prompt_box_maximized(): boolean {
  return read_string_preference(prompt_box_maximized_preference);
}

export function write_prompt_box_maximized(prompt_box_maximized: boolean): void {
  write_string_preference(prompt_box_maximized_storage_key, prompt_box_maximized);
}

export function read_expert(): boolean {
  return read_string_preference(expert_preference);
}

export function write_expert(expert: boolean): void {
  write_string_preference(expert_storage_key, expert);
}

export function read_cache_clock_face(): Cache_clock_face_id {
  return read_string_preference(cache_clock_face_preference);
}

export function write_cache_clock_face(face: Cache_clock_face_id): void {
  write_string_preference(cache_clock_face_storage_key, face);
}

const library_sort_key_preference: String_preference<Library_sort_key> = {
  key: library_sort_key_storage_key,
  resolve: resolve_library_sort_key,
  default_value: default_library_sort.key,
};

const library_sort_direction_preference: String_preference<Library_sort_direction> = {
  key: library_sort_direction_storage_key,
  resolve: resolve_library_sort_direction,
  default_value: default_library_sort.direction,
};

// The key and the direction are two entries, so each one falls back on its own when it is lost or unrecognised.
export function read_library_sort(): Library_sort {
  return {
    key: read_string_preference(library_sort_key_preference),
    direction: read_string_preference(library_sort_direction_preference),
  };
}

export function write_library_sort(sort: Library_sort): void {
  write_string_preference(library_sort_key_storage_key, sort.key);
  write_string_preference(library_sort_direction_storage_key, sort.direction);
}

// The shelf of the conversations with no shelf yet has no category, so its folded state is an entry of its own beside the folded categories.
const unshelved_folded_preference: String_preference<boolean> = {
  key: unshelved_folded_storage_key,
  resolve: resolve_boolean_preference,
  default_value: false,
};

export function read_unshelved_folded(): boolean {
  return read_string_preference(unshelved_folded_preference);
}

export function write_unshelved_folded(folded: boolean): void {
  write_string_preference(unshelved_folded_storage_key, folded);
}

// The voice a reading is spoken in, one of the speech model's voices; a stored name the build does not offer reads as the default.
const voice_preference: String_preference<Speech_voice> = {
  key: voice_storage_key,
  resolve: resolve_speech_voice,
  default_value: default_speech_voice,
};

export function read_voice(): Speech_voice {
  return read_string_preference(voice_preference);
}

export function write_voice(voice: Speech_voice): void {
  write_string_preference(voice_storage_key, voice);
}

// The person's own tone prompt for the voice, any text including none: a stored text wins, a missing one reads the authored tuning, and a reset removes the entry so the tuning is back.
export function read_voice_tone_prompt(): string {
  return read_string_entry({ key: voice_tone_prompt_storage_key }) ?? authored_voice_tone_prompt;
}

export function write_voice_tone_prompt(prompt: string): void {
  write_string_entry({ key: voice_tone_prompt_storage_key, value: prompt });
}

export function reset_voice_tone_prompt(): void {
  remove_entry({ key: voice_tone_prompt_storage_key });
}

export const validate_expert_world_ids: Record_validator<string[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    expect_non_empty_string(entry, `${field_path_prefix}[${index}]`),
  );

export function read_expert_world_ids(): string[] {
  return read_unvaulted_JSON_entry({
    key: expert_world_ids_storage_key,
    validate: validate_expert_world_ids,
    default_value: [],
  });
}

// Every world opens in friendly mode by default, so only the expert worlds are stored and the entry goes with the last of them.
export function write_expert_world_membership(world_id: string, is_member: boolean): void {
  const current = read_expert_world_ids();
  if (current.includes(world_id) === is_member) return;
  const next = is_member ? [...current, world_id] : current.filter((id) => id !== world_id);
  if (next.length === 0) {
    remove_entry({ key: expert_world_ids_storage_key });
    return;
  }
  write_JSON_entry({ key: expert_world_ids_storage_key, value: next, validate: validate_expert_world_ids });
}
