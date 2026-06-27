import { describe, it, expect, beforeEach } from "vitest";

import { create_user, update_current_user } from "@src/storage/user_store";
import { current_UI_strings } from "@src/localisation/current_UI_strings";

// `configuration` differs between the catalogs ("Configuration" vs "Konfiguration"), so it is the
// telltale that the live read resolved to the right locale.
describe("localisation — current_UI_strings reads the live stored language", () => {
  beforeEach(() => window.localStorage.clear());

  it("defaults to English when no user has been created", () => {
    expect(current_UI_strings().home.configuration).toBe("Configuration");
  });

  it("follows the stored language through the resolver, legacy labels and messy casing included", () => {
    create_user("Ada");

    update_current_user({ language: "deutsch" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");

    update_current_user({ language: "  EN-US  " });
    expect(current_UI_strings().home.configuration).toBe("Configuration");

    update_current_user({ language: "de" });
    expect(current_UI_strings().home.configuration).toBe("Konfiguration");
  });

  it("falls back to English for a garbage stored language rather than breaking", () => {
    create_user("Bram");
    update_current_user({ language: "🦄 not a language" });
    expect(current_UI_strings().home.configuration).toBe("Configuration");
  });
});
