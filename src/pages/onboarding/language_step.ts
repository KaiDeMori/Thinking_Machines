import type { Navigate } from "../../app_router";
import { locale_options } from "../../localisation/locale";
import { write_language } from "../../storage/preference_store";
import { begin_or_resume_onboarding_user } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

export function render_language_step(mount_point: HTMLElement, navigate: Navigate): void {
  const choose = (language: string) => {
    begin_or_resume_onboarding_user();
    write_language(language);
    navigate({ name: "onboarding", step: "appearance" });
  };

  for (const locale of locale_options) {
    mount_point.append(build_choice_button(locale.endonym, () => choose(locale.id)));
  }
}
