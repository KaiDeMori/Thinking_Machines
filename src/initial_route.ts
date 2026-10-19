import type { Route } from "./app_router";
import { is_any_personal_data_stored } from "./backup/personal_data_check";
import { read_onboarding_completion_flag } from "./storage/onboarding_completion_flag_store";
import { read_first_startup_language, read_stored_api_key } from "./storage/technical_config_storage";
import { read_active_conversation_id } from "./storage/active_conversation_id_store";
import { read_onboarding_resume_step } from "./storage/onboarding_resume_step_store";

export async function determine_initial_route(): Promise<Route> {
  // Without an API key, the per-install language decides between the two first pages of the first startup: the language page until a language is chosen there, the API key page after, so a reload on either lands on it again.
  if (read_stored_api_key() === null) {
    return read_first_startup_language() === undefined ? { name: "first_startup_language" } : { name: "API_key" };
  }
  // The question page of the first startup is for a browser that holds nothing of the person's, so a reload on it or on the restore page lands on it again, and a browser that lost only its API key goes on past it. A check that failed has not shown that no personal data is stored, so it counts as personal data stored. The check has logged the failure.
  const personal_data_stored = await is_any_personal_data_stored().catch(() => true);
  if (!personal_data_stored) return { name: "first_startup_question" };
  if (!read_onboarding_completion_flag()) return { name: "onboarding", step: read_onboarding_resume_step() };
  if (read_active_conversation_id() !== null) return { name: "conversation" };
  return { name: "home" };
}

// Re-exported from the store for the converter of Otis 1 Backups, which imports it from here.
export { is_resumable_onboarding_step } from "./storage/onboarding_resume_step_store";
