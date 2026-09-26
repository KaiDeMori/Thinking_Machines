import { read_string_entry, remove_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB: the router reads the onboarding resume step at boot, before any async work runs, so the read must be synchronous.
const onboarding_resume_step_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_resume_step";

export function read_onboarding_resume_step(): string | null {
  return read_string_entry({ area: "local_storage", key: onboarding_resume_step_storage_key });
}

export function save_onboarding_resume_step(step: string): void {
  write_string_entry({ area: "local_storage", key: onboarding_resume_step_storage_key, value: step });
}

export function clear_onboarding_resume_step(): void {
  remove_entry({ area: "local_storage", key: onboarding_resume_step_storage_key });
}
