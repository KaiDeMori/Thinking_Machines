import type { Onboarding_step, Route } from "./app_router";
import { read_onboarding_completion_flag } from "./storage/onboarding_completion_flag_store";
import { read_stored_api_key } from "./storage/technical_config_storage";
import { read_active_conversation_id } from "./storage/active_conversation_id_store";
import { read_onboarding_resume_step } from "./storage/onboarding_resume_step_store";

export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (!read_onboarding_completion_flag()) {
    const onboarding_resume_step = read_onboarding_resume_step();
    return {
      name: "onboarding",
      step: is_resumable_onboarding_step(onboarding_resume_step) ? onboarding_resume_step : "language",
    };
  }
  if (read_active_conversation_id() !== null) return { name: "conversation" };
  return { name: "home" };
}

const resumable_onboarding_steps: readonly Onboarding_step[] = [
  "appearance",
  "visual_representation",
  "welcome",
  "meet_otis",
];

// Exported for the converter of Otis 1 Backups, which carries an Otis 1 resume step only when this router resumes it.
export function is_resumable_onboarding_step(step: string | null): step is Onboarding_step {
  return step !== null && (resumable_onboarding_steps as readonly string[]).includes(step);
}
