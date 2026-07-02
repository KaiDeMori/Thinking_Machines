import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { clear_onboarding_resume_step } from "../../storage/session_state_store";
import { write_user_situation } from "../../storage/user_profile_store";
import { read_current_user } from "../../storage/user_store";
import { build_continue_button } from "./onboarding";

// The first user_situation — the user's real-world setting. The real mood-select flow is a
// later milestone; here continuing writes one stub preset so at least one situation exists
// and the assembler seam is exercised (see planning/new_user_onboarding.md and
// planning/data_and_storage.md). Onboarding closes into Home.
const placeholder_user_situation = { location: "example location", description: "example situation" };

export function render_first_situation_step(mount_point: HTMLElement, navigate: Navigate): void {
  const page_heading = document.createElement("h1");
  page_heading.textContent = current_UI_strings().onboarding.first_situation.page_heading;

  // Placeholder body — the real mood-select situation flow arrives with M4.
  const body = document.createElement("p");
  body.textContent = "Situation content placeholder.";

  const continue_button = build_continue_button(() => {
    void seed_user_situation_and_finish();
  });

  async function seed_user_situation_and_finish(): Promise<void> {
    const current_user = read_current_user();
    if (current_user) {
      await write_user_situation(current_user.user_id, placeholder_user_situation);
    }
    // Onboarding is complete — a future reload lands on Home, not back in the flow.
    clear_onboarding_resume_step();
    navigate({ name: "home" });
  }

  mount_point.append(page_heading, body, continue_button);
}
