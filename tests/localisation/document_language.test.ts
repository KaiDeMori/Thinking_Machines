import { describe, it, expect, beforeEach } from "vitest";

import {
  begin_or_resume_onboarding_user,
  clear_onboarding_user_id,
  create_user,
  update_current_user,
  update_onboarding_user,
} from "@src/storage/user_store";
import { locale_options } from "@src/localisation/locale";
import {
  apply_current_user_document_language,
  language_tag_for_locale,
  locale_id_for_document_language,
} from "@src/localisation/document_language";

describe("localisation — document language", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.lang = "";
  });

  it("maps each locale to its BCP 47 language tag", () => {
    expect(language_tag_for_locale("english")).toBe("en");
    expect(language_tag_for_locale("deutsch")).toBe("de");
    expect(language_tag_for_locale("espanol")).toBe("es");
  });

  it("carries a primary language tag without a region for every offered locale", () => {
    for (const option of locale_options) {
      expect(language_tag_for_locale(option.id)).toMatch(/^[a-z]{2}$/);
    }
  });

  it("marks the document English when no user exists", () => {
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("en");
  });

  it("follows the current user's stored language", () => {
    create_user("Ada");
    update_current_user({ language: "espanol" });
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("es");

    update_current_user({ language: "DEUTSCH" });
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("de");
  });

  it("falls back to English for a garbage stored language", () => {
    create_user("Bram");
    update_current_user({ language: "🦄 not a language" });
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("en");
  });

  it("lets an in-progress onboarding language win over the current user's language", () => {
    create_user("Ada");
    update_current_user({ language: "english" });
    begin_or_resume_onboarding_user();
    update_onboarding_user({ language: "espanol" });
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("es");

    clear_onboarding_user_id();
    apply_current_user_document_language();
    expect(document.documentElement.lang).toBe("en");
  });

  it("reads the locale back from the document root by its primary subtag, ignoring case and region", () => {
    document.documentElement.lang = "de";
    expect(locale_id_for_document_language()).toBe("deutsch");
    document.documentElement.lang = "es";
    expect(locale_id_for_document_language()).toBe("espanol");
    document.documentElement.lang = "en-US";
    expect(locale_id_for_document_language()).toBe("english");
    document.documentElement.lang = "DE";
    expect(locale_id_for_document_language()).toBe("deutsch");
  });

  it("resolves an empty or unknown document language to English", () => {
    document.documentElement.lang = "";
    expect(locale_id_for_document_language()).toBe("english");
    document.documentElement.lang = "fr";
    expect(locale_id_for_document_language()).toBe("english");
  });

  it("round-trips every offered locale through the document root", () => {
    for (const option of locale_options) {
      document.documentElement.lang = language_tag_for_locale(option.id);
      expect(locale_id_for_document_language()).toBe(option.id);
    }
  });
});
