import type { Navigate, Onboarding_step } from "../../app_router";
import { log_onboarding_step, set_log_key } from "../../diagnostics/file_log";
import { save_onboarding_resume_step } from "../../storage/onboarding_resume_step_store";
import { render_meet_otis_step } from "./meet_otis_step";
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
  // Every step is saved, so a reload resumes onboarding where it was left.
  save_onboarding_resume_step(step);
  switch (step) {
    case "appearance":
      return render_appearance_step(mount_point, navigate);
    case "visual_representation":
      return render_visual_representation_step(mount_point, navigate);
    case "welcome":
      return render_welcome_step(mount_point, navigate);
    case "meet_otis":
      return render_meet_otis_step(mount_point, navigate);
  }
}
