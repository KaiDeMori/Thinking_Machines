import {
  find_family_model,
  otis_model,
  otis_reasoning_effort,
  selectable_reasoning_efforts,
  stored_only_otis_model_ids,
  type Online_model_id,
  type Otis_reasoning_effort,
} from "../anthropic/anthropic_models";
import type { Cache_control } from "../anthropic/anthropic_types";
import { resolve_locale_id, type Locale_id } from "../localisation/locale";
import { read_string_preference, resolve_boolean_preference, type String_preference } from "./preference_store";
import { read_string_entry, remove_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

export const anthropic_api_key_storage_key: Prefixed_storage_identifier = "otis_dio_anthropic_api_key";

export function read_stored_api_key(): string | null {
  return read_string_entry({ key: anthropic_api_key_storage_key });
}

export function write_stored_api_key(api_key: string): void {
  write_string_entry({ key: anthropic_api_key_storage_key, value: api_key });
  remove_entry({ key: API_key_removal_flag_storage_key });
}

export function clear_stored_api_key(): void {
  remove_entry({ key: anthropic_api_key_storage_key });
}

// The speech provider's key, optional and per install like the Anthropic key; the features that need it read the availability map, never this entry.
export const OpenAI_API_key_storage_key: Prefixed_storage_identifier = "otis_dio_openai_api_key";

export function read_stored_OpenAI_API_key(): string | null {
  return read_string_entry({ key: OpenAI_API_key_storage_key });
}

export function write_stored_OpenAI_API_key(api_key: string): void {
  write_string_entry({ key: OpenAI_API_key_storage_key, value: api_key });
}

export function clear_stored_OpenAI_API_key(): void {
  remove_entry({ key: OpenAI_API_key_storage_key });
}

export const API_key_removal_flag_storage_key: Prefixed_storage_identifier = "otis_dio_API_key_removal_flag";

// Absent reads as false: only the removal of a confirmed-invalid API key sets the flag, and storing an API key removes it.
export function read_API_key_removal_flag(): boolean {
  return read_string_entry({ key: API_key_removal_flag_storage_key }) === "true";
}

export function set_API_key_removal_flag(): void {
  write_string_entry({ key: API_key_removal_flag_storage_key, value: "true" });
}

/**
 * The prompt-cache TTL — derived from the SDK's own cache-control type, so only values the API
 * actually accepts are assignable here.
 */
export type Cache_TTL = NonNullable<Cache_control["ttl"]>;

export const cache_enabled_storage_key: Prefixed_storage_identifier = "otis_dio_cache_enabled";
export const cache_TTL_storage_key: Prefixed_storage_identifier = "otis_dio_cache_TTL";

const cache_enabled_preference: String_preference<boolean> = {
  key: cache_enabled_storage_key,
  resolve: resolve_boolean_preference,
  default_value: true,
};

export function read_cache_enabled(): boolean {
  return read_string_preference(cache_enabled_preference);
}

// Independent of cache_TTL's storage entry, so toggling this can never disturb the configured TTL.
export function write_cache_enabled(cache_enabled: boolean): void {
  write_string_entry({ key: cache_enabled_storage_key, value: String(cache_enabled) });
}

const cache_TTL_preference: String_preference<Cache_TTL> = {
  key: cache_TTL_storage_key,
  resolve: (stored) => (stored === "5m" || stored === "1h" ? stored : undefined),
  default_value: "5m",
};

export function read_cache_TTL(): Cache_TTL {
  return read_string_preference(cache_TTL_preference);
}

// Independent of cache_enabled's storage entry, so this can be set while caching is disabled.
export function write_cache_TTL(cache_TTL: Cache_TTL): void {
  write_string_entry({ key: cache_TTL_storage_key, value: cache_TTL });
}

// The two entries as one choice, the way the technical configuration and the cache switch show it.
export type Cache_selection = "no_caching" | Cache_TTL;

export function read_cache_selection(): Cache_selection {
  return read_cache_enabled() ? read_cache_TTL() : "no_caching";
}

export function write_cache_selection(selection: Cache_selection): void {
  if (selection === "no_caching") {
    write_cache_enabled(false);
    return;
  }
  write_cache_enabled(true);
  write_cache_TTL(selection);
}

// The length of each cache TTL: what the cache clock counts against, and what the keep-warm's buffer is measured from.
export const cache_TTL_milliseconds: Record<Cache_TTL, number> = {
  "5m": 5 * 60_000,
  "1h": 60 * 60_000,
};

export const otis_model_storage_key: Prefixed_storage_identifier = "otis_dio_otis_model";
export const otis_reasoning_effort_storage_key: Prefixed_storage_identifier = "otis_dio_otis_reasoning_effort";

/**
 * The default conversation settings, per install: what a new conversation starts with, and what
 * meet-Otis and the connection test run on, since they have no conversation. The first default is
 * the constants otis_model and otis_reasoning_effort; the Model section of the technical
 * configuration changes the stored default from there, one key at a time.
 */
export interface Default_conversation_settings {
  model: Online_model_id;
  reasoning_effort: Otis_reasoning_effort;
}

// A stored version reads as the version its family runs on, so a chosen family outlasts a model update. Falls back to otis_model on an empty store or on a value that names no family.
const otis_model_preference: String_preference<Online_model_id> = {
  key: otis_model_storage_key,
  resolve: find_family_model,
  default_value: otis_model,
};

// Falls back to otis_reasoning_effort on an empty store, on a value written by an older build, or on a hand-edited one.
const otis_reasoning_effort_preference: String_preference<Otis_reasoning_effort> = {
  key: otis_reasoning_effort_storage_key,
  resolve: (stored) => selectable_reasoning_efforts.find((effort) => effort === stored),
  default_value: otis_reasoning_effort,
};

export function read_default_conversation_settings(): Default_conversation_settings {
  return {
    model: read_string_preference(otis_model_preference),
    reasoning_effort: read_string_preference(otis_reasoning_effort_preference),
  };
}

function find_conversation_model(stored_model: string): Online_model_id | undefined {
  return stored_only_otis_model_ids.find((model_id) => model_id === stored_model) ?? find_family_model(stored_model);
}

/** The model the settings backfill gives a conversation without settings, read from a stored default entry of localStorage or of an archive: a stored-only version as it is, any other as the version its family runs on. */
export function resolve_default_otis_model_entry(stored_entry: string | undefined): Online_model_id {
  if (stored_entry === undefined) return otis_model_preference.default_value;
  return find_conversation_model(stored_entry) ?? otis_model_preference.default_value;
}

export function write_default_otis_model(model: Online_model_id): void {
  write_string_entry({ key: otis_model_storage_key, value: model });
}

export function write_default_reasoning_effort(effort: Otis_reasoning_effort): void {
  write_string_entry({ key: otis_reasoning_effort_storage_key, value: effort });
}

// The model a conversation runs on, read from the id it stores: a stored-only version as it is, any other version as the one its family runs on, and a value that names no family as the default's model, so a stored id never stops a conversation.
export function resolve_stored_otis_model(stored_model: string): Online_model_id {
  return find_conversation_model(stored_model) ?? read_default_conversation_settings().model;
}

// The per-install language, written by the language page of the first startup before the API key page. The interface language turns to it while no language preference is stored (`active_locale_id`), and the initial route reads it while no API key is stored.
export const first_startup_language_storage_key: Prefixed_storage_identifier = "otis_dio_first_startup_language";

// Answers nothing while no per-install language is stored. A stored value that names no locale reads as none, so the initial route offers the language page again.
export function read_first_startup_language(): Locale_id | undefined {
  const stored = read_string_entry({ key: first_startup_language_storage_key });
  return stored === null ? undefined : resolve_locale_id(stored);
}

export function write_first_startup_language(language: Locale_id): void {
  write_string_entry({ key: first_startup_language_storage_key, value: language });
}

export const seen_otis_version_storage_key: Prefixed_storage_identifier = "otis_dio_seen_otis_version";

export function read_seen_otis_version(): string | null {
  return read_string_entry({ key: seen_otis_version_storage_key });
}

export function write_seen_otis_version(otis_version: string): void {
  write_string_entry({ key: seen_otis_version_storage_key, value: otis_version });
}

// Every key this module owns. None of them is personal data (`is_any_personal_data_stored`), because the person sets each of them again in a few clicks.
export const technical_config_storage_keys: readonly string[] = [
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  cache_enabled_storage_key,
  cache_TTL_storage_key,
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
  first_startup_language_storage_key,
  seen_otis_version_storage_key,
];
