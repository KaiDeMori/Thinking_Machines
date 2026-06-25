import type { Navigate } from "../../app_router";
import { build_intro_body } from "./intro_body";
import { build_continue_button } from "./onboarding";

export function render_explain_step(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.append(
    build_intro_body(),
    build_continue_button(() => navigate({ name: "onboarding", step: "meet_otis" })),
  );
}
