import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import {
  notebook_home_page_title,
  write_notebook_page,
} from "../../storage/notebook_store";
import { read_current_user } from "../../storage/user_store";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";
import { build_continue_button } from "./onboarding";

// Meet Otis — the scripted conversation that seeds the notebook home page "Who I'm thinking with".
// Until the live conversation and its structured-output close land, continuing writes a thin but
// real starter home page in Otis's voice, so a new user opens on a genuine (if sparse) read rather
// than a placeholder (see planning/new_user_onboarding.md and planning/prompt_composition.md).
const thin_starter_home_page =
  "We have only just met, so I hardly know you yet — and that is exactly right. I will keep " +
  "my honest read of you here and let it fill in as we think together: what you care about, " +
  "how you like to work a problem, what is worth remembering. I hold it lightly and revise it " +
  "freely — it is a sketch, never a verdict.";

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
    void seed_notebook_home_and_continue();
  });

  async function seed_notebook_home_and_continue(): Promise<void> {
    const current_user = read_current_user();
    if (current_user) {
      await write_notebook_page(
        current_user.user_id,
        notebook_home_page_title,
        thin_starter_home_page,
      );
    }
    navigate({ name: "onboarding", step: "first_situation" });
  }

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, body, continue_button);
}
