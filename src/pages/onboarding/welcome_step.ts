import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";

// The empty-seat welcome: Otis is already here, and the user's first move is to sit down
// beside it — the "ready to begin" threshold made concrete. The page also carries the short
// what-this-is explanation, so the invitation and the idea are one canonical piece of text;
// the same content is re-readable any time from the config hub (see
// planning/new_user_onboarding.md). The seat-taking is deliberately the user's own action,
// so the button reads as the choice to sit rather than a generic "Continue".

export function build_welcome_content(): HTMLElement {
  const text = current_UI_strings();
  const container = document.createElement("div");

  const scene_image = build_visual_representation_scene_image(
    "sit_with_me",
    text.onboarding.welcome.scene_alt,
  );
  if (scene_image) container.append(scene_image);

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.welcome.page_heading;
  container.append(page_heading);

  for (const paragraph_text of text.onboarding.welcome.paragraphs) {
    const paragraph = document.createElement("p");
    paragraph.textContent = paragraph_text;
    container.append(paragraph);
  }
  return container;
}

export function render_welcome_step(mount_point: HTMLElement, navigate: Navigate): void {
  const take_a_seat_button = document.createElement("button");
  take_a_seat_button.type = "button";
  take_a_seat_button.textContent = current_UI_strings().onboarding.welcome.take_a_seat;
  take_a_seat_button.addEventListener("click", () =>
    navigate({ name: "onboarding", step: "meet_otis" }),
  );

  mount_point.append(build_welcome_content(), take_a_seat_button);
}
