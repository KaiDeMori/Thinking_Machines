import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { place_forward_step } from "../../ui/fixed_actions";
import { build_appearance_controls, build_appearance_layout } from "../appearance_controls";

export function render_appearance_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.appearance.page_heading;

  const sub_line = document.createElement("p");
  sub_line.append(
    document.createTextNode(text.onboarding.appearance.sub_line),
    document.createElement("br"),
    document.createTextNode(text.onboarding.changeable_later),
  );

  mount_point.append(page_heading, sub_line, build_appearance_layout([build_appearance_controls()]));
  place_forward_step(text.common.continue, () =>
    navigate({ name: "onboarding", step: "visual_representation" }),
  );
}
