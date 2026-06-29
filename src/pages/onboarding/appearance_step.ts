import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { build_appearance_controls, build_appearance_layout } from "../appearance_controls";
import { build_continue_button } from "./onboarding";

// The appearance step: the new user shapes how the app looks and reads — theme, reading font, code
// font, and text size — with a live preview, before choosing a name. The very same controls appear
// later on the Config → Appearance page (see src/pages/appearance_controls.ts). Choices are stored on
// the in-progress onboarding user and applied live; "Continue" moves on to the name step.
export function render_appearance_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.appearance.page_heading;

  const sub_line = document.createElement("p");
  sub_line.textContent = text.onboarding.appearance.sub_line;

  const footer_note = document.createElement("p");
  footer_note.textContent = text.onboarding.changeable_later;

  mount_point.append(
    page_heading,
    sub_line,
    build_appearance_layout([
      build_appearance_controls(),
      footer_note,
      build_continue_button(() => navigate({ name: "onboarding", step: "name" })),
    ]),
  );
}
