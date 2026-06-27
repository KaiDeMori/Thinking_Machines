import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";

// The empty-seat welcome: Otis is already here, and the user's first move is to sit down
// beside it — the "ready to begin" threshold made concrete (see
// planning/new_user_onboarding.md). The seat-taking is deliberately the user's own action,
// so the button reads as the choice to sit rather than a generic "Continue".
export function render_welcome_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const scene_image = build_visual_representation_scene_image(
    "sit_with_me",
    text.onboarding.welcome.scene_alt,
  );

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.welcome.page_heading;

  const body = document.createElement("p");
  body.textContent = text.onboarding.welcome.body;

  const take_a_seat_button = document.createElement("button");
  take_a_seat_button.type = "button";
  take_a_seat_button.textContent = text.onboarding.welcome.take_a_seat;
  take_a_seat_button.addEventListener("click", () =>
    navigate({ name: "onboarding", step: "explain" }),
  );

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, body, take_a_seat_button);
}
