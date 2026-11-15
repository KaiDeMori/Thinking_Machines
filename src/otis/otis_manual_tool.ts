import otis_manual_markdown from "../../documentation/Otis_Manual.md?raw";
import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Tool } from "../anthropic/anthropic_types";
import { create_logger } from "../diagnostics/otis_log";
import { active_locale_id } from "../localisation/current_UI_strings";
import { label_pairs_for_locale, type Label_pair } from "../localisation/label_table";
import { language_hint_for_locale } from "../localisation/language_hint";
import type { Locale_id } from "../localisation/locale";
import { pagemark_colour_ids, pagemark_glyph_ids } from "../storage/pagemark_store";
import type { Tool_bundle } from "./tool_composition";

export const read_otis_manual_tool_name = "read_otis_manual";

const manual_log = create_logger("manual");

const no_tool_input = { type: "object", additionalProperties: false, properties: {}, required: [] } as const;

export const read_otis_manual_tool: Tool = {
  name: read_otis_manual_tool_name,
  description: `Read the manual for this app — the manual the person can open for themselves. Reach for it when the app itself is the question: a page, a control, a setting, where something is stored, what happens when. It returns the whole manual as text, in English. When the person's interface language is not English, the result ends with the interface labels in that language, each beside its English label. It is optional — reach for it only when the app is what they are asking about — and the person sees nothing of it.
  `,
  strict: true,
  input_schema: { ...no_tool_input },
};

/**
 * The chapter that follows the manual's own text: the names of the pagemark glyphs and the number of their colours.
 * The interface shows a glyph as a picture only, so the manual file, which the person reads too, names none; the names are for Otis alone.
 * The chapter is written from what the pagemark store knows, so a glyph added there is named here without another change.
 */
function pagemark_glyphs_chapter(): string {
  return [
    "## Pagemark glyphs",
    "",
    "The interface shows each glyph as a picture only. The names below are for talking about the glyphs:",
    "",
    ...pagemark_glyph_ids.map((glyph_id) => `- ${glyph_id}`),
    "",
    `Each glyph comes in ${pagemark_colour_ids.length} colours.`,
  ].join("\n");
}

/**
 * The manual as Otis reads it, through the tool, the calm tools and the flow stream alike: the file's text, English whatever the interface language is, and after it the chapter of the pagemark glyphs.
 * An empty file stays empty, so a caller that checks for a manual without text finds it.
 */
export function evaluate_read_otis_manual(): Text_tool_result {
  const file_text = otis_manual_markdown.trimEnd();
  if (file_text === "") return { text: "", is_error: false };
  return { text: `${file_text}\n\n${pagemark_glyphs_chapter()}\n`, is_error: false };
}

// A line break inside a text is written \n, so a text takes one line of the table.
function on_one_line(text: string): string {
  return text.replaceAll("\n", "\\n");
}

// One line per text: the English text, a separator, the text in the interface language.
function label_table_line(pair: Label_pair): string {
  return `${on_one_line(pair.english)} | ${on_one_line(pair.translation)}`;
}

// What follows the manual when the interface language is not English: a heading that says what the table is, and the table. When the table cannot be made, a line that says so stands in its place.
function label_table_section(locale_id: Locale_id): string {
  const language = language_hint_for_locale(locale_id);
  try {
    const lines = label_pairs_for_locale(locale_id).map(label_table_line);
    return (
      `The interface labels as the app shows them, English first and then in ${language}, the person's interface language. A value the app fills in is written in braces, and a line break inside a label as \\n.\n\n${lines.join("\n")}`
    );
  } catch (caught_error) {
    manual_log.error("the interface labels could not be listed", caught_error);
    return `The interface labels in ${language} could not be listed this time.`;
  }
}

// The result of the read_otis_manual tool for the interface language: the manual, and after it, in a language other than English, the labels of that language beside their English labels.
export function evaluate_read_otis_manual_for_locale(locale_id: Locale_id): Text_tool_result {
  const manual = evaluate_read_otis_manual();
  if (locale_id === "english") return manual;
  return { text: `${manual.text.trimEnd()}\n\n${label_table_section(locale_id)}`, is_error: false };
}

export const otis_manual_tool_bundle: Tool_bundle = {
  tools: [read_otis_manual_tool],
  dispatch: async () => evaluate_read_otis_manual_for_locale(active_locale_id()),
};
