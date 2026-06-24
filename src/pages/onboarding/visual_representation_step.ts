import type { Navigate } from "../../app_router";
import { update_current_user } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

// The option and footer note are verbatim from planning/phrases_and_wording.md. Only one
// representation exists for now; more are planned.
export function render_visual_representation_step(mount_point: HTMLElement, navigate: Navigate): void {
  const page_heading = document.createElement("h1");
  page_heading.textContent = "Visual representation";

  const footer_note = document.createElement("p");
  footer_note.textContent = "This can still be changed later.";

  const choose = (visual_representation: string) => {
    update_current_user({ visual_representation });
    navigate({ name: "onboarding", step: "welcome" });
  };

  mount_point.append(
    page_heading,
    build_choice_button("Soki classic", () => choose("Soki classic")),
    footer_note,
  );
}
