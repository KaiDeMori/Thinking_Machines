import type { Navigate, Onboarding_step } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { save_onboarding_resume_step } from "../../storage/session_state_store";
import { render_language_step } from "./language_step";
import { render_meet_otis_step } from "./meet_otis_step";
import { render_name_step } from "./name_step";
import { render_appearance_step } from "./appearance_step";
import { render_visual_representation_step } from "./visual_representation_step";
import { render_welcome_step } from "./welcome_step";

// New-user onboarding as a sequence of routed steps. Each step records its choice (language, theme,
// name, visual representation) or runs its content (welcome, meet Otis) before advancing.
export function render_onboarding_step(
  mount_point: HTMLElement,
  navigate: Navigate,
  step: Onboarding_step,
): void {
  mount_point.replaceChildren();
  // From the name promotion onward the user is current, so a reload would land them on Home and
  // silently truncate onboarding — recording the step lets determine_initial_route resume it. The
  // pre-promotion steps stay unrecorded on purpose: their abandoned half-user is never chosen
  // again. Cleared when the meet-Otis step completes — the last step of onboarding.
  if (step !== "language" && step !== "appearance" && step !== "name") {
    save_onboarding_resume_step(step);
  }
  switch (step) {
    case "language":
      return render_language_step(mount_point, navigate);
    case "appearance":
      return render_appearance_step(mount_point, navigate);
    case "name":
      return render_name_step(mount_point, navigate);
    case "visual_representation":
      return render_visual_representation_step(mount_point, navigate);
    case "welcome":
      return render_welcome_step(mount_point, navigate);
    case "meet_otis":
      return render_meet_otis_step(mount_point, navigate);
  }
}

export function build_choice_button(label: string, on_choose: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", on_choose);
  return button;
}

export function build_continue_button(on_continue: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = current_UI_strings().common.continue;
  button.addEventListener("click", on_continue);
  return button;
}
