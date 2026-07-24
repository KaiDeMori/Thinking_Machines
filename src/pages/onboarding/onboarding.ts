import type { Navigate, Onboarding_step } from "../../app_router";
import { log_onboarding_step, set_log_key } from "../../diagnostics/file_log";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { save_onboarding_resume_step } from "../../storage/session_state_store";
import { render_language_step } from "./language_step";
import { render_meet_otis_step } from "./meet_otis_step";
import { render_name_step } from "./name_step";
import { render_appearance_step } from "./appearance_step";
import { render_visual_representation_step } from "./visual_representation_step";
import { render_welcome_step } from "./welcome_step";

export function render_onboarding_step(
  mount_point: HTMLElement,
  navigate: Navigate,
  step: Onboarding_step,
): void {
  mount_point.replaceChildren();
  set_log_key("onboarding");
  log_onboarding_step(step);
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
