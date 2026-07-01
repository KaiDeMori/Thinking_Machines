import type { Route } from "./app_router";
import { read_stored_api_key } from "./storage/technical_config_storage";
import { read_active_topic_pointer } from "./storage/session_state_store";
import { read_current_user } from "./storage/user_store";

// On app-open: configure the key first, then — if no user exists yet — begin the new-user flow at
// the language choice (its first step), then resume a live Topic if the active-Topic pointer is
// set, otherwise land on Home (see planning/application_flow.md). All inputs are localStorage-backed,
// so this decision is pure with respect to IndexedDB.
export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (read_current_user() === null) return { name: "onboarding", step: "language" };
  if (read_active_topic_pointer() !== null) return { name: "conversation" };
  return { name: "home" };
}
