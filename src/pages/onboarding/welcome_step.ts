import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { build_visual_representation_scene_image_when_ready } from "../../visual_representation/visual_representation_scene_image";

export async function build_welcome_content(): Promise<HTMLElement> {
  const text = current_UI_strings();
  const container = document.createElement("div");

  const scene_image = await build_visual_representation_scene_image_when_ready(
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
  void initialize_welcome_step(mount_point, navigate);
}

async function initialize_welcome_step(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const take_a_seat_button = document.createElement("button");
  take_a_seat_button.type = "button";
  take_a_seat_button.textContent = current_UI_strings().onboarding.welcome.take_a_seat;
  take_a_seat_button.addEventListener("click", () =>
    navigate({ name: "onboarding", step: "meet_otis" }),
  );

  const content = await build_welcome_content();
  mount_point.append(content, take_a_seat_button);
}
