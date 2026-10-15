import UI_strings_contract_source from "./UI_strings_contract.ts?raw";
import { UI_strings_for_locale } from "./current_UI_strings";
import type { Locale_id } from "./locale";
import { declared_contract, type Declared_member, type Declared_parameter } from "./UI_strings_declarations";

export interface Label_pair {
  english: string;
  translation: string;
}

type Text_function = (...values: unknown[]) => string;

// The English catalog is the reference the other catalogs are written from.
const reference_locale_id: Locale_id = "english";

// The text of every member of the contract in English, paired with its text in the given locale, in the order the contract declares them. The contract's text gives the order and the parameters of each function; the English catalog, which the compiler holds to exactly the contract's keys, gives the values. A member added to the contract is in the pairing without a line changed here. A group is walked into, a list pairs element by element, and a function is written out with its parameters as placeholders.
export function label_pairs_for_locale(locale_id: Locale_id): Label_pair[] {
  const pairs: Label_pair[] = [];
  collect_pairs(
    declared_contract(UI_strings_contract_source, "UI_strings"),
    UI_strings_for_locale(reference_locale_id),
    UI_strings_for_locale(locale_id),
    "UI_strings",
    pairs,
  );
  return pairs;
}

function collect_pairs(
  declared: Declared_member | undefined,
  english: unknown,
  translation: unknown,
  path: string,
  pairs: Label_pair[],
): void {
  if (typeof english === "string") {
    pairs.push({ english, translation: typeof translation === "string" ? translation : "" });
    return;
  }
  if (typeof english === "function") {
    if (declared?.kind !== "function") throw new Error(`The contract declares no function at ${path}.`);
    pairs.push({
      english: written_out(english as Text_function, declared.parameters, path),
      translation:
        typeof translation === "function" ? written_out(translation as Text_function, declared.parameters, path) : "",
    });
    return;
  }
  if (Array.isArray(english)) {
    const translated_texts: unknown[] = Array.isArray(translation) ? translation : [];
    for (let index = 0; index < Math.max(english.length, translated_texts.length); index += 1) {
      pairs.push({ english: text_at(english, index, path), translation: text_at(translated_texts, index, path) });
    }
    return;
  }
  if (typeof english === "object" && english !== null) {
    const english_members = english as Record<string, unknown>;
    const translated_members = (typeof translation === "object" && translation !== null ? translation : {}) as Record<
      string,
      unknown
    >;
    const declared_members = declared?.kind === "group" ? declared.members : new Map<string, Declared_member>();
    for (const key of new Set([...declared_members.keys(), ...Object.keys(english_members)])) {
      if (!(key in english_members)) continue;
      collect_pairs(declared_members.get(key), english_members[key], translated_members[key], `${path}.${key}`, pairs);
    }
    return;
  }
  throw new Error(`The text at ${path} is neither a string, a function, a list nor a group.`);
}

function text_at(texts: unknown[], index: number, path: string): string {
  const text = texts[index];
  if (text === undefined) return "";
  if (typeof text !== "string") throw new Error(`Entry ${index} of the list at ${path} is not a string.`);
  return text;
}

// Two dates that differ in every field, so the two texts a date makes differ at their first and at their last token wherever a format puts the date.
const first_sample_date = (): Date => new Date(2012, 10, 23, 18, 47, 29);
const second_sample_date = (): Date => new Date(2001, 9, 5, 3, 4, 11);

// Runs of letters and digits, and runs of everything else. Joined again, the tokens are the text.
const text_token_pattern = /[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu;

function text_tokens_of(text: string): string[] {
  return text.match(text_token_pattern) ?? [];
}

function placeholder_for(parameter: Declared_parameter): unknown {
  const placeholder = `{${parameter.name}}`;
  switch (parameter.type) {
    case "number":
      // Prints as its placeholder and compares as 2, so a text that tells counts apart, with `> 0` or `=== 1`, is written out in its plural form with all its parts.
      return { [Symbol.toPrimitive]: (hint: string): string | number => (hint === "number" ? 2 : placeholder) };
    case "Date":
      return first_sample_date();
    default:
      return placeholder;
  }
}

// The tokens of a text that change when only one value of it changes: everything between the tokens the two texts share at their start and at their end. Nothing when the value does not show in the text.
function changing_tokens(tokens: string[], tokens_with_other_value: string[]): { start: number; end: number } | undefined {
  let start = 0;
  while (start < tokens.length && start < tokens_with_other_value.length && tokens[start] === tokens_with_other_value[start]) {
    start += 1;
  }
  if (start === tokens.length && start === tokens_with_other_value.length) return undefined;
  let shared_at_end = 0;
  while (
    shared_at_end < tokens.length - start &&
    shared_at_end < tokens_with_other_value.length - start &&
    tokens[tokens.length - 1 - shared_at_end] === tokens_with_other_value[tokens_with_other_value.length - 1 - shared_at_end]
  ) {
    shared_at_end += 1;
  }
  return { start, end: tokens.length - shared_at_end };
}

// A function text is written out with each parameter as its name in braces. A date can only be formatted for real, never printed as a placeholder, so the text is made twice with two different dates: what differs between the two is where the date stands, and the braces take its place. A date that shows twice in one text takes everything between its two places with it.
function written_out(render: Text_function, parameters: readonly Declared_parameter[], path: string): string {
  try {
    const values = parameters.map(placeholder_for);
    const tokens = text_tokens_of(render(...values));
    const date_places = parameters.flatMap((parameter, index) => {
      if (parameter.type !== "Date") return [];
      const values_with_other_date = values.map((value, value_index) => (value_index === index ? second_sample_date() : value));
      const place = changing_tokens(tokens, text_tokens_of(render(...values_with_other_date)));
      return place === undefined ? [] : [{ ...place, name: parameter.name }];
    });
    for (const { start, end, name } of date_places.sort((first, second) => second.start - first.start)) {
      tokens.splice(start, end - start, `{${name}}`);
    }
    return tokens.join("");
  } catch (caught_error) {
    const reason = caught_error instanceof Error ? caught_error.message : String(caught_error);
    throw new Error(`The text at ${path} could not be written out with placeholders: ${reason}`);
  }
}
