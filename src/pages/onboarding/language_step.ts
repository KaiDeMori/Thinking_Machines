import type { Navigate } from "../../app_router";
import { write_language } from "../../storage/preference_store";
import { build_language_control } from "../language_control";

export function render_language_step(mount_point: HTMLElement, navigate: Navigate): void {
  const choose = (language: string) => {
    write_language(language);
    navigate({ name: "onboarding", step: "appearance" });
  };

  mount_point.append(...build_language_control(choose));
}
