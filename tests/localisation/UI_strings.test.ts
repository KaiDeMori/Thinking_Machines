import { describe, it, expect } from "vitest";

import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";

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

  it("has none of the keys the removed user carried, on any of the three catalogs", () => {
    for (const locale of locales) {
      const text = UI_strings_for_locale(locale) as unknown as Record<string, unknown>;
      expect(Object.prototype.hasOwnProperty.call(text, "users")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(text, "create_user")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(text.config_hub as object, "users")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(text.appearance as object, "name_heading")).toBe(false);
    }
  });

  it("carries onboarding.meet_otis.scene_alt on every catalog", () => {
    for (const locale of locales) {
      const text = UI_strings_for_locale(locale);
      expect(text.onboarding.meet_otis.scene_alt.length).toBeGreaterThan(0);
    }
  });

  it("carries the exact backup_explanation text on every catalog", () => {
    expect(UI_strings_english.backup_restore.backup_explanation).toBe(
      "A backup holds everything Otis stores in this browser: your conversations, notebook, custom styles, and settings. The API key and the diagnostics log are not included.",
    );
    expect(UI_strings_deutsch.backup_restore.backup_explanation).toBe(
      "Ein Backup enthält alles, was Otis in diesem Browser speichert: deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen. Der API-Key und das Diagnose-Log sind nicht enthalten.",
    );
    expect(UI_strings_espanol.backup_restore.backup_explanation).toBe(
      "Una copia de seguridad contiene todo lo que Otis guarda en este navegador: tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes. La clave de API y el registro de diagnóstico no se incluyen.",
    );
  });

  it("carries the exact confirm_overwrite paragraph after the question, on every catalog", () => {
    const after_first_break = (text: string): string => text.split("\n\n").slice(1).join("\n\n");
    expect(after_first_break(UI_strings_english.backup_restore.confirm_overwrite(new Date(0)))).toBe(
      "Everything Otis currently stores in this browser — your conversations, notebook, custom styles, and settings — will be replaced. This cannot be undone.",
    );
    expect(after_first_break(UI_strings_deutsch.backup_restore.confirm_overwrite(new Date(0)))).toBe(
      "Alles, was Otis derzeit in diesem Browser speichert — deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen — wird ersetzt. Das lässt sich nicht rückgängig machen.",
    );
    expect(after_first_break(UI_strings_espanol.backup_restore.confirm_overwrite(new Date(0)))).toBe(
      "Todo lo que Otis guarda actualmente en este navegador — tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes — se sustituirá. Esto no se puede deshacer.",
    );
  });

  it("carries the exact onboarding.meet_otis.scene_alt text on every catalog", () => {
    expect(UI_strings_english.onboarding.meet_otis.scene_alt).toBe(
      "Otis sits beside you, taking in who you are as you first meet.",
    );
    expect(UI_strings_deutsch.onboarding.meet_otis.scene_alt).toBe(
      "Otis sitzt neben dir und nimmt beim ersten Kennenlernen wahr, wer du bist.",
    );
    expect(UI_strings_espanol.onboarding.meet_otis.scene_alt).toBe(
      "Otis está sentado a tu lado, descubriendo quién eres en este primer encuentro.",
    );
  });

  it("has no type_something_first key in prompt_box, on any of the three catalogs", () => {
    for (const locale of locales) {
      expect(Object.prototype.hasOwnProperty.call(UI_strings_for_locale(locale).prompt_box, "type_something_first")).toBe(
        false,
      );
    }
  });
});
