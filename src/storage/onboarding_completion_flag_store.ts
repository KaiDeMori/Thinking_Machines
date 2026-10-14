import { read_string_preference, type String_preference } from "./preference_store";
import { write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB: the router reads the flag at boot, before any async work runs, so the read must be synchronous. The key is exported for the converter of Otis 1 Backups, which writes the entry without reading it.
export const onboarding_completion_flag_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_completion_flag";

// Only "true" is recognised: any other value reads as not set, and a present one is logged once per page load. A lost flag runs onboarding again, and meet-Otis finds its wrapped meeting, so nothing is discarded.
const onboarding_completion_flag_preference: String_preference<boolean> = {
  key: onboarding_completion_flag_storage_key,
  resolve: (stored) => (stored === "true" ? true : undefined),
  default_value: false,
};

export function read_onboarding_completion_flag(): boolean {
  return read_string_preference(onboarding_completion_flag_preference);
}

export function set_onboarding_completion_flag(): void {
  write_string_entry({ key: onboarding_completion_flag_storage_key, value: "true" });
}
