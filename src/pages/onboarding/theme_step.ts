import type { Navigate } from "../../app_router";
import { update_current_user } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

// All copy here is verbatim from planning/phrases_and_wording.md. Options are listed with the
// pre-selected one first. The choice is recorded but not yet applied — theming is a later
// milestone, so there is no stylesheet to switch.
export function render_theme_step(mount_point: HTMLElement, navigate: Navigate): void {
  const opening_line = document.createElement("h1");
  opening_line.textContent = "Hello fellow being!";

  const sub_line = document.createElement("p");
  sub_line.textContent = "Before we begin: How do you want this page to look?";

  const footer_note = document.createElement("p");
  footer_note.textContent = "This can still be changed later.";

  const choose = (theme: string) => {
    update_current_user({ theme });
    navigate({ name: "onboarding", step: "visual_representation" });
  };

  mount_point.append(
    opening_line,
    sub_line,
    build_choice_button("light (positive-bias)", () => choose("light (positive-bias)")),
    build_choice_button("dark (positive-bias)", () => choose("dark (positive-bias)")),
    build_choice_button("pastel (cute-bias 😊)", () => choose("pastel (cute-bias 😊)")),
    footer_note,
  );
}
