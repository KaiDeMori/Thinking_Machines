import { describe, it, expect } from "vitest";

import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";

const locales = ["english", "deutsch"] as const;

// Invisible, control, and combining code points are built from their numbers so this source file
// stays plain ASCII and the exact bytes under test are never ambiguous.
const tab = String.fromCharCode(0x09);
const newline = String.fromCharCode(0x0a);
const control_character = String.fromCharCode(0x01);
const zero_width_space = String.fromCharCode(0x200b);
const zero_width_joiner = String.fromCharCode(0x200d);
const byte_order_mark = String.fromCharCode(0xfeff);
const combining_acute = String.fromCharCode(0x0301);
const precomposed_e_acute = String.fromCharCode(0x00e9);
const right_to_left_override = String.fromCharCode(0x202e);
const pop_directional_formatting = String.fromCharCode(0x202c);
const em_dash = String.fromCodePoint(0x2014);

type Shape = { [key: string]: "string" | "function" | Shape };

// The `satisfies UI_strings` declaration already guarantees each catalog covers every key; this
// reduces a catalog to the kind (string vs function) of each leaf so the two can be compared,
// catching any locale that fills a key with the wrong shape of value.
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

// C0 control characters, DEL, the zero-width family, and the byte-order mark — invisible gremlins
// that should never ride along inside an authored interface string.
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

// Replicas of the catalogs' own date formatters, so the expected date suffix is pinned within the
// run without depending on a specific ICU version's exact wording.
const date_formatters: Record<(typeof locales)[number], Intl.DateTimeFormat> = {
  english: new Intl.DateTimeFormat("en", { dateStyle: "medium" }),
  deutsch: new Intl.DateTimeFormat("de", { dateStyle: "medium" }),
};

// Titles come from the user's own first words, so the interpolation must survive anything.
const gremlin_titles: Record<string, string> = {
  empty: "",
  only_whitespace: "   ",
  contains_an_em_dash: `a ${em_dash} b ${em_dash} c`,
  template_literal_syntax: "before ${1 + 1} `${alert(1)}` after",
  backslashes_and_quotes: 'C:\\Users\\gremlin "quoted" \'single\'',
  newlines_and_tabs: `line one${newline}line two${tab}end`,
  control_character: `before${control_character}after`,
  zero_width: `a${zero_width_space}b${zero_width_joiner}c${byte_order_mark}d`,
  decomposed_diacritic: `e${combining_acute}cole`,
  rtl_and_override: `${right_to_left_override}مرحبا${pop_directional_formatting} שלום`,
  emoji_zwj: `${String.fromCodePoint(0x1f469)}${zero_width_joiner}${String.fromCodePoint(0x1f467)} family`,
  german_and_cjk: "Fußgängerübergänge ÄÖÜ ß 東京タワー 北京",
  surrounding_whitespace: "  spaced title  ",
  very_long: "x".repeat(5000),
};

describe("localisation — UI string catalogs", () => {
  it("English and German share an identical shape", () => {
    expect(shape_of(UI_strings_for_locale("deutsch"))).toEqual(shape_of(UI_strings_for_locale("english")));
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

  describe("shelf_entry interpolation survives gremlin titles", () => {
    const created_at = new Date("2026-01-03T12:00:00Z");

    for (const [name, title] of Object.entries(gremlin_titles)) {
      it(`keeps the title verbatim and the date intact — ${name}`, () => {
        for (const locale of locales) {
          const entry = UI_strings_for_locale(locale).home.shelf_entry(title, created_at);
          const expected_date = date_formatters[locale].format(created_at);
          expect(entry.startsWith(title)).toBe(true);
          expect(entry.endsWith(expected_date)).toBe(true);
          expect(entry.length).toBeGreaterThan(title.length + expected_date.length);
        }
      });
    }

    it("does not evaluate template-literal syntax inside the title", () => {
      const entry = UI_strings_for_locale("english").home.shelf_entry("${1 + 1}", created_at);
      expect(entry.startsWith("${1 + 1}")).toBe(true);
      expect(entry.startsWith("2")).toBe(false);
    });

    it("does not normalise a decomposed character in the title", () => {
      const entry = UI_strings_for_locale("english").home.shelf_entry(`e${combining_acute}`, created_at);
      expect(entry).toContain(`e${combining_acute}`);
      expect(entry).not.toContain(precomposed_e_acute);
    });
  });
});
