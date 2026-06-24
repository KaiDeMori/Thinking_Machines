import type { Navigate } from "../../app_router";
import { build_continue_button } from "./onboarding";

// Soki invites the user to sit. Copy is authored in a later milestone; placeholder for now.
export function render_welcome_step(mount_point: HTMLElement, navigate: Navigate): void {
  const page_heading = document.createElement("h1");
  page_heading.textContent = "Welcome";

  const body = document.createElement("p");
  body.textContent = "Welcome content placeholder.";

  mount_point.append(
    page_heading,
    body,
    build_continue_button(() => navigate({ name: "onboarding", step: "explain" })),
  );
}
