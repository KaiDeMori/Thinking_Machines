import { describe, it, expect } from "vitest";

import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";

const locales = ["english", "deutsch", "espanol"] as const;

type Shape = { [key: string]: "string" | "function" | Shape };

function shape_of(value: object): Shape {
  const result: Shape = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") result[key] = "string";
    else if (typeof entry === "function") result[key] = "function";
    else if (entry && typeof entry === "object") result[key] = shape_of(entry);
    else throw new Error(`Unexpected catalog entry at "${key}"`);
  }
  return result;
}

function collect_authored_strings(value: object): string[] {
  const collected: string[] = [];
  for (const entry of Object.values(value)) {
    if (typeof entry === "string") collected.push(entry);
    else if (entry && typeof entry === "object") collected.push(...collect_authored_strings(entry));
  }
  return collected;
}

function has_invisible_gremlin(text: string): boolean {
  for (const character of text) {
    const code_point = character.codePointAt(0) ?? 0;
    if (code_point <= 0x1f) return true;
    if (code_point === 0x7f) return true;
    if (code_point >= 0x200b && code_point <= 0x200d) return true;
    if (code_point === 0xfeff) return true;
  }
  return false;
}

const date_formatters: Record<(typeof locales)[number], Intl.DateTimeFormat> = {
  english: new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }),
  deutsch: new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" }),
  espanol: new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }),
};

describe("localisation — UI string catalogs", () => {
  it("every catalog shares the English shape", () => {
    for (const locale of locales) {
      expect(shape_of(UI_strings_for_locale(locale))).toEqual(shape_of(UI_strings_for_locale("english")));
    }
  });

  it("authored strings are non-empty, trimmed, and free of control or zero-width gremlins", () => {
    for (const locale of locales) {
      for (const authored of collect_authored_strings(UI_strings_for_locale(locale))) {
        expect(authored.length).toBeGreaterThan(0);
        expect(authored).toBe(authored.trim());
        expect(has_invisible_gremlin(authored)).toBe(false);
      }
    }
  });

  it("shelf_date formats the creation moment as the locale's date and time", () => {
    const created_at = new Date("2026-01-03T12:00:00Z");
    for (const locale of locales) {
      expect(UI_strings_for_locale(locale).home.shelf_date(created_at)).toBe(date_formatters[locale].format(created_at));
    }
  });

  it("carries the English wording for the manual feature's two labels", () => {
    const text = UI_strings_for_locale("english");
    expect(text.conversation_start.intent_questions.help_with_this_place).toBe("Need help with this place?");
    expect(text.config_hub.manual).toBe("Manual");
  });

  it("carries the user-deletion and name-heading strings, confirm_delete_user naming the given user", () => {
    for (const locale of locales) {
      const text = UI_strings_for_locale(locale);
      expect(text.users.delete_user.length).toBeGreaterThan(0);
      expect(text.appearance.name_heading.length).toBeGreaterThan(0);
      expect(text.users.confirm_delete_user("Robin")).toContain("Robin");
    }
  });

  it("has no type_something_first key in prompt_box, on any of the three catalogs", () => {
    for (const locale of locales) {
      expect(Object.prototype.hasOwnProperty.call(UI_strings_for_locale(locale).prompt_box, "type_something_first")).toBe(
        false,
      );
    }
  });
});
