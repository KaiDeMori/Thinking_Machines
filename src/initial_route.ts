import type { Onboarding_step, Route } from "./app_router";
import { read_stored_api_key } from "./storage/technical_config_storage";
import {
  read_active_topic_pointer,
  read_onboarding_resume_step,
} from "./storage/session_state_store";
import { read_current_user } from "./storage/user_store";

// On app-open: configure the key first, then — if no user exists yet — begin the new-user flow at
// the language choice (its first step), then land an already-promoted user back on their
// unfinished onboarding step if one is recorded, then resume a live Topic if the active-Topic
// pointer is set, otherwise land on Home (see planning/application_flow.md). All inputs are
// localStorage-backed, so this decision is pure with respect to IndexedDB.
export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (read_current_user() === null) return { name: "onboarding", step: "language" };
  const onboarding_resume_step = read_onboarding_resume_step();
  if (is_resumable_onboarding_step(onboarding_resume_step)) {
    return { name: "onboarding", step: onboarding_resume_step };
  }
  if (read_active_topic_pointer() !== null) return { name: "conversation" };
  return { name: "home" };
}

// Only the steps after the name promotion are ever recorded (before it, the half-made onboarding
// user is abandoned on reload by design); the stored string is untrusted, so it is checked against
// the real steps before it becomes a route.
const resumable_onboarding_steps: readonly Onboarding_step[] = [
  "visual_representation",
  "welcome",
  "explain",
  "meet_otis",
  "first_situation",
];

function is_resumable_onboarding_step(step: string | null): step is Onboarding_step {
  return step !== null && (resumable_onboarding_steps as readonly string[]).includes(step);
}
