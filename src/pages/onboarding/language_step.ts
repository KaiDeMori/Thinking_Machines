import type { Navigate } from "../../app_router";
import { locale_options } from "../../localisation/locale";
import { begin_or_resume_onboarding_user, update_effective_current_user } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

// The first step of new-user onboarding: pick the interface language before any localised text is
// shown, so the page is deliberately bare — just the language buttons, each labelled with its own
// name (an endonym, never translated). Choosing here starts the new user's record (or resumes one
// already in progress) and sets the language on it, so the rest of onboarding renders in that
// language (see planning/new_user_onboarding.md). It is stored as a stable locale id, and language
// is a soft preference — a hint, not a restriction.
export function render_language_step(mount_point: HTMLElement, navigate: Navigate): void {
  const choose = (language: string) => {
    begin_or_resume_onboarding_user();
    update_effective_current_user({ language });
    navigate({ name: "onboarding", step: "appearance" });
  };

  for (const locale of locale_options) {
    mount_point.append(build_choice_button(locale.endonym, () => choose(locale.id)));
  }
}
