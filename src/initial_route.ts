import type { Onboarding_step, Route } from "./app_router";
import { read_stored_api_key } from "./storage/technical_config_storage";
import { read_active_conversation_id } from "./storage/active_conversation_id_store";
import { read_onboarding_resume_step } from "./storage/onboarding_resume_step_store";
import { read_current_user } from "./storage/user_store";

export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (read_current_user() === null) return { name: "onboarding", step: "language" };
  const onboarding_resume_step = read_onboarding_resume_step();
  if (is_resumable_onboarding_step(onboarding_resume_step)) {
    return { name: "onboarding", step: onboarding_resume_step };
  }
  if (read_active_conversation_id() !== null) return { name: "conversation" };
  return { name: "home" };
}

const resumable_onboarding_steps: readonly Onboarding_step[] = [
  "visual_representation",
  "welcome",
  "meet_otis",
];

function is_resumable_onboarding_step(step: string | null): step is Onboarding_step {
  return step !== null && (resumable_onboarding_steps as readonly string[]).includes(step);
}
