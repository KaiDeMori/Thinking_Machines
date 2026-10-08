import { read_string_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB: the router reads the flag at boot, before any async work runs, so the read must be synchronous. The key is exported for the converter of Otis 1 Backups, which writes the entry without reading it.
export const onboarding_completion_flag_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_completion_flag";

// Any value other than "true" reads as not set: a lost flag runs onboarding again, and meet-Otis finds its wrapped meeting, so nothing is discarded.
export function read_onboarding_completion_flag(): boolean {
  return read_string_entry({ key: onboarding_completion_flag_storage_key }) === "true";
}

export function set_onboarding_completion_flag(): void {
  write_string_entry({ key: onboarding_completion_flag_storage_key, value: "true" });
}
