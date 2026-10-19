import type { Onboarding_step } from "../app_router";
import { read_string_preference, type String_preference } from "./preference_store";
import { remove_entry, write_string_entry } from "./seam/local_storage_seam";
import type { Prefixed_storage_identifier } from "./storage_prefix";

// localStorage, not IndexedDB: the router reads the onboarding resume step at boot, before any async work runs, so the read must be synchronous. The key is exported for the converter of Otis 1 Backups, which writes the entry without reading it.
export const onboarding_resume_step_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_resume_step";

const resumable_onboarding_steps: readonly Onboarding_step[] = [
  "appearance",
  "visual_representation",
  "welcome",
  "meet_otis",
];

// Exported for the converter of Otis 1 Backups, which carries an Otis 1 resume step only when the onboarding resumes at it.
export function is_resumable_onboarding_step(step: string | null): step is Onboarding_step {
  return step !== null && (resumable_onboarding_steps as readonly string[]).includes(step);
}

// Only a resumable step is recognised: any other value reads as the appearance step, and a present one is logged once per page load. A lost step restarts an unfinished onboarding at the appearance step.
const onboarding_resume_step_preference: String_preference<Onboarding_step> = {
  key: onboarding_resume_step_storage_key,
  resolve: (stored) => (is_resumable_onboarding_step(stored) ? stored : undefined),
  default_value: "appearance",
};

export function read_onboarding_resume_step(): Onboarding_step {
  return read_string_preference(onboarding_resume_step_preference);
}

export function save_onboarding_resume_step(step: string): void {
  write_string_entry({ key: onboarding_resume_step_storage_key, value: step });
}

export function clear_onboarding_resume_step(): void {
  remove_entry({ key: onboarding_resume_step_storage_key });
}
