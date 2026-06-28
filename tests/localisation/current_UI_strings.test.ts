import { describe, it, expect, beforeEach } from "vitest";

import {
  begin_or_resume_onboarding_user,
  clear_onboarding_user_id,
  create_user,
  update_current_user,
  update_onboarding_user,
} from "@src/storage/user_store";
import { current_UI_strings } from "@src/localisation/current_UI_strings";

// `configuration` differs between the catalogs ("Configuration" vs "Konfiguration"), so it is the
// telltale that the live read resolved to the right locale.
describe("localisation — current_UI_strings reads the live stored language", () => {
  beforeEach(() => {
    window.localStorage.clear();
    // The in-progress onboarding pointer lives in sessionStorage, so clear it too between cases.
    window.sessionStorage.clear();
  });

  it("defaults to English when no user has been created", () => {
    expect(current_UI_strings().home.configuration).toBe("Configuration");
  });

  it("follows the stored language through the resolver, messy casing and whitespace included", () => {
    create_user("Ada");

    update_current_user({ language: "deutsch" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");

    update_current_user({ language: "  ENGLISH  " });
    expect(current_UI_strings().home.configuration).toBe("Configuration");

    update_current_user({ language: "DEUTSCH" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");
  });

  it("falls back to English for a garbage stored language rather than breaking", () => {
    create_user("Bram");
    update_current_user({ language: "🦄 not a language" });
    expect(current_UI_strings().home.configuration).toBe("Configuration");
  });

  it("lets an in-progress onboarding language win over the current user's language", () => {
    create_user("Ada");
    update_current_user({ language: "english" });
    expect(current_UI_strings().home.configuration).toBe("Configuration");

    // A new user is being added and has just picked German; the interface follows the pick at once,
    // without disturbing the still-current English user.
    begin_or_resume_onboarding_user();
    update_onboarding_user({ language: "deutsch" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");

    // Abandoning the new-user flow returns resolution to the still-current English user.
    clear_onboarding_user_id();
    expect(current_UI_strings().home.configuration).toBe("Configuration");
  });

  it("uses the in-progress onboarding language before any user exists", () => {
    begin_or_resume_onboarding_user();
    update_onboarding_user({ language: "deutsch" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");
  });
});
