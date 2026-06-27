import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { write_character_sheet } from "../../storage/user_profile_store";
import { read_current_user } from "../../storage/user_store";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";
import { build_continue_button } from "./onboarding";

// Meet Otis — the scripted conversation that seeds the character sheet. In this skeleton it
// is a placeholder with no model call: continuing exercises the structured-output →
// character-sheet seam by writing a stub sheet, which a later milestone replaces with the
// real meet-Otis conversation and structured-output close (see planning/new_user_onboarding.md
// and planning/prompt_composition.md).
const placeholder_character_sheet = "example character sheet";

export function render_meet_otis_step(mount_point: HTMLElement, navigate: Navigate): void {
  const scene_image = build_visual_representation_scene_image(
    "create_user_character_sheet",
    "Otis sits beside the user, taking in who they are as their conversation begins.",
  );

  const page_heading = document.createElement("h1");
  page_heading.textContent = current_UI_strings().onboarding.meet_otis.page_heading;

  // Placeholder body — the real meet-Otis conversation arrives with M4 (notebook seeding).
  const body = document.createElement("p");
  body.textContent = "Meet-Otis content placeholder.";

  const continue_button = build_continue_button(() => {
    void seed_character_sheet_and_continue();
  });

  async function seed_character_sheet_and_continue(): Promise<void> {
    const current_user = read_current_user();
    if (current_user) {
      await write_character_sheet(current_user.user_id, placeholder_character_sheet);
    }
    navigate({ name: "onboarding", step: "first_situation" });
  }

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, body, continue_button);
}
