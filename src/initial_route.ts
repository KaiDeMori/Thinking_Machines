import type { Route } from "./app_router";
import { read_onboarding_completion_flag } from "./storage/onboarding_completion_flag_store";
import { read_stored_api_key } from "./storage/technical_config_storage";
import { read_active_conversation_id } from "./storage/active_conversation_id_store";
import { read_onboarding_resume_step } from "./storage/onboarding_resume_step_store";

export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (!read_onboarding_completion_flag()) return { name: "onboarding", step: read_onboarding_resume_step() };
  if (read_active_conversation_id() !== null) return { name: "conversation" };
  return { name: "home" };
}

// Re-exported from the store for the converter of Otis 1 Backups, which imports it from here.
export { is_resumable_onboarding_step } from "./storage/onboarding_resume_step_store";
