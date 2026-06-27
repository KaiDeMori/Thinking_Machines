import type { Navigate } from "../../app_router";
import { locale_options } from "../../localisation/locale";
import { write_pending_onboarding_language } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

// The first step of new-user onboarding: pick the interface language before any localised text is
// shown, so the page is deliberately bare — just the language buttons, each labelled with its own
// name (an endonym, never translated). The choice is held in a transient pending slot and applied
// to the user when they are created (see planning/internationalisation.md); it is stored as a stable
// locale id, and language is a soft preference — a hint, not a restriction.
export function render_language_step(mount_point: HTMLElement, navigate: Navigate): void {
  const choose = (language: string) => {
    write_pending_onboarding_language(language);
    navigate({ name: "create_user" });
  };

  for (const locale of locale_options) {
    mount_point.append(build_choice_button(locale.endonym, () => choose(locale.id)));
  }
}
