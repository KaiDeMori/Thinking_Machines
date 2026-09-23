import type { Text_tool_result, Tool_dispatch } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { escape_shown_in_chat_markers } from "../otis/shown_in_chat";
import type { Tool_bundle } from "../otis/tool_composition";
import { reply_text_of_transcript } from "../otis/transcript_text";
import type { Turn_write_set } from "../otis/turn_write_set";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";
import { cap_text, capped_length_note, type Capped_text } from "./capped_text";
import { render_conversation_history_overview, resolve_history_title } from "./conversation_history_overview";
import {
  previous_conversations_of,
  type Conversation_history_snapshot,
} from "./conversation_history_snapshot";
import { format_history_date } from "./history_date";
import { max_first_prompt_line_length } from "./shelf";

export const conversation_history_overview_tool_name = "conversation_history_overview";
export const conversation_history_read_tool_name = "conversation_history_read";
export const conversation_history_search_tool_name = "conversation_history_search";

// Decided by testing: how much of each reply the read tool returns, and how many matches a search lists.
export const read_tool_reply_head_length = 800;
export const search_result_cap = 20;

export const excerpts_per_conversation = 3;
export const excerpt_radius = 60;
const unsorted_category_label = "unsorted";
const person_label = "Person";
const otis_label = "Otis";
const no_reply_placeholder = "(no reply)";
const no_turns_placeholder = "(no turns yet)";

export const search_modes = ["phrase", "any_word", "all_words", "regex"] as const;
export type Search_mode = (typeof search_modes)[number];

function is_search_mode(value: unknown): value is Search_mode {
  return typeof value === "string" && (search_modes as readonly string[]).includes(value);
}

// No prose layer stands behind these: the descriptions alone carry when to reach for them.
export const conversation_history_read_tools: Tool[] = [
  {
    name: conversation_history_overview_tool_name,
    description:
      "See the shelf of the person's previous conversations with you: every category with its conversations — " +
      "date, title, summary, and conversation_id — then the unsorted ones by date and first line. The conversation " +
      "you are in is not on it. Reach for this when they refer back to something you talked about before, or when " +
      "what you have already covered together would change your reply. It is quick, and the person sees nothing of it. " +
      `With \`uncapped: false\`, the first line that stands in for an unsorted conversation's title is capped at ${max_first_prompt_line_length} characters. ` +
      "With `uncapped: true`, nothing is capped. The result begins with one line that says whether a cap cut anything. " +
      "A cap only shortens what you see here; the stored conversations are always complete.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { uncapped: { type: "boolean" } },
      required: ["uncapped"],
    },
  },
  {
    name: conversation_history_read_tool_name,
    description:
      "Read one previous conversation by its conversation_id: its date, title, category, and summary, then the " +
      "transcript as numbered turns, each with the person's prompt and your reply. Find the id through the overview " +
      `or the search. With \`uncapped: false\`, each reply is capped at its first ${read_tool_reply_head_length} characters, ` +
      `and a title taken from the first prompt line at ${max_first_prompt_line_length}; prompts are never capped. ` +
      "With `uncapped: true`, nothing is capped. The result begins with one line that says whether a cap cut anything, " +
      "and every capped text says how much of it you see. A cap only shortens what you see here; the stored " +
      "conversations are always complete.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { conversation_id: { type: "string" }, uncapped: { type: "boolean" } },
      required: ["conversation_id", "uncapped"],
    },
  },
  {
    name: conversation_history_search_tool_name,
    description:
      "Search every previous conversation across titles, summaries, prompts, and your replies. `mode` decides how " +
      "`query` is read: `phrase` finds the query as one run of characters, so \"black hole\" also finds \"black holes\"; " +
      "`any_word` splits the query on spaces and finds a conversation that contains at least one of the words; " +
      "`all_words` splits the same way and needs every word somewhere in the conversation; `regex` reads the query as " +
      "a JavaScript regular expression. `case_sensitive` applies to every mode. Each hit lists its date, title, category, " +
      "conversation_id, its number of matches, and excerpts around the matches. Each excerpt names its source: `Title`, " +
      "`Summary`, or a numbered turn with `Person` or `Otis` — the same turn numbers conversation_history_read shows. " +
      `With \`uncapped: false\`, the ${search_result_cap} newest matching conversations are listed, each with up to ` +
      `${excerpts_per_conversation} excerpts of up to ${excerpt_radius} characters on each side of a match, and a title ` +
      `taken from the first prompt line is capped at ${max_first_prompt_line_length} characters. With \`uncapped: true\`, ` +
      "nothing is capped: every matching conversation, every match, and each excerpt is the whole title, summary, " +
      "prompt, or reply that contains it. The result begins with one line that says whether a cap cut anything. " +
      "A cap only shortens what you see here; the stored conversations are always complete. For the moments when the " +
      "overview alone does not say where something was said.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: { type: "string" },
        mode: { type: "string", enum: search_modes },
        case_sensitive: { type: "boolean" },
        uncapped: { type: "boolean" },
      },
      required: ["query", "mode", "case_sensitive", "uncapped"],
    },
  },
];

const uncapped_error: Text_tool_result = { text: "`uncapped` must be true or false.", is_error: true };

export function evaluate_conversation_history_read_tool(
  snapshot: Conversation_history_snapshot,
  tool_use: Tool_use_block,
): Text_tool_result {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const previous = previous_conversations_of(snapshot);
  switch (tool_use.name) {
    case conversation_history_overview_tool_name:
      return overview_conversations(snapshot, previous, input.uncapped);
    case conversation_history_read_tool_name:
      return read_conversation(
        snapshot,
        previous,
        typeof input.conversation_id === "string" ? input.conversation_id.trim() : "",
        input.uncapped,
      );
    case conversation_history_search_tool_name:
      return search_conversations(
        snapshot,
        previous,
        typeof input.query === "string" ? input.query.trim() : "",
        input.mode,
        input.case_sensitive,
        input.uncapped,
      );
    default:
      return { text: `Unknown tool '${tool_use.name}'.`, is_error: true };
  }
}

export function create_conversation_history_read_dispatch(
  user_id: string,
  active_conversation_id: string,
  write_set: Turn_write_set,
): Tool_dispatch {
  return async (tool_use) =>
    evaluate_conversation_history_read_tool(
      await write_set.read_history_snapshot(user_id, active_conversation_id),
      tool_use,
    );
}

export function conversation_history_read_tool_bundle(
  user_id: string,
  active_conversation_id: string,
  write_set: Turn_write_set,
): Tool_bundle {
  return {
    tools: conversation_history_read_tools,
    dispatch: create_conversation_history_read_dispatch(user_id, active_conversation_id, write_set),
  };
}

export function category_name_of(
  categories: readonly Stored_conversation_category[],
  conversation: Stored_conversation,
): string | null {
  if (!conversation.category_id) return null;
  return categories.find((category) => category.category_id === conversation.category_id)?.name ?? null;
}

const uncapped_frame_line = "Uncapped: everything below is whole.";
const capped_nothing_cut_frame_line = "Capped, but nothing was cut: everything below is whole.";

type Overview_frame =
  | { kind: "uncapped" }
  | { kind: "capped_nothing_cut" }
  | { kind: "capped_with_cuts"; capped_title_count: number };

function overview_conversations(
  snapshot: Conversation_history_snapshot,
  previous: Stored_conversation[],
  uncapped: unknown,
): Text_tool_result {
  if (typeof uncapped !== "boolean") return uncapped_error;
  const rendering = render_conversation_history_overview(previous, snapshot.categories, {
    render_title: (conversation) => render_labelled_title(resolve_history_title(conversation, uncapped)),
  });
  if (previous.length === 0) return { text: rendering, is_error: false };
  const capped_title_count = previous.filter(
    (conversation) => resolve_history_title(conversation, uncapped).kind === "capped",
  ).length;
  const frame: Overview_frame = uncapped
    ? { kind: "uncapped" }
    : capped_title_count === 0
      ? { kind: "capped_nothing_cut" }
      : { kind: "capped_with_cuts", capped_title_count };
  return { text: `${overview_frame_line(frame)}\n\n${rendering}`, is_error: false };
}

function overview_frame_line(frame: Overview_frame): string {
  switch (frame.kind) {
    case "uncapped":
      return uncapped_frame_line;
    case "capped_nothing_cut":
      return capped_nothing_cut_frame_line;
    case "capped_with_cuts":
      return `Capped: ${capped_titles_part(frame.capped_title_count)}. The stored conversations are complete. Call again with uncapped: true to see everything whole.`;
  }
}

type Read_frame =
  | { kind: "uncapped" }
  | { kind: "capped_nothing_cut" }
  | { kind: "capped_with_cuts"; title_capped: boolean; capped_reply_turn_numbers: number[] };

interface Read_turn {
  turn_number: number;
  user_prompt: string;
  reply: Capped_text | null;
}

function read_conversation(
  snapshot: Conversation_history_snapshot,
  previous: Stored_conversation[],
  conversation_id: string,
  uncapped: unknown,
): Text_tool_result {
  if (!conversation_id) {
    return {
      text: "A conversation_id is required. The overview lists every previous conversation with its id.",
      is_error: true,
    };
  }
  if (conversation_id === snapshot.active_conversation_id) {
    return { text: "That id is this very conversation, which is not on the shelf yet.", is_error: true };
  }
  const conversation = previous.find((candidate) => candidate.conversation_id === conversation_id);
  if (!conversation) {
    return {
      text: `No previous conversation with the id '${conversation_id}'. The overview lists every previous conversation with its id.`,
      is_error: true,
    };
  }
  if (typeof uncapped !== "boolean") return uncapped_error;

  const title = resolve_history_title(conversation, uncapped);
  const reply_cap_length = uncapped ? null : read_tool_reply_head_length;
  const read_turns: Read_turn[] = conversation.turns
    .map((turn, index) => ({ turn, turn_number: index + 1 }))
    .filter(({ turn }) => turn.user_prompt.trim().length > 0)
    .map(({ turn, turn_number }) => {
      const reply_text = reply_text_of_transcript(turn.messages ?? []);
      return {
        turn_number,
        user_prompt: turn.user_prompt,
        reply: reply_text ? cap_text(reply_text, reply_cap_length) : null,
      };
    });
  const capped_reply_turn_numbers = read_turns
    .filter((read_turn) => read_turn.reply?.kind === "capped")
    .map((read_turn) => read_turn.turn_number);
  const title_capped = title.kind === "capped";
  const frame: Read_frame = uncapped
    ? { kind: "uncapped" }
    : title_capped || capped_reply_turn_numbers.length > 0
      ? { kind: "capped_with_cuts", title_capped, capped_reply_turn_numbers }
      : { kind: "capped_nothing_cut" };

  const summary = (conversation.summary ?? "").trim();
  const header = [
    `Date: ${format_history_date(conversation.created_at)}`,
    render_labelled_line("Title", title),
    `Category: ${escape_shown_in_chat_markers(category_name_of(snapshot.categories, conversation) ?? unsorted_category_label)}`,
    summary ? `Summary: ${escape_shown_in_chat_markers(summary)}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
  const transcript =
    read_turns.length === 0 ? no_turns_placeholder : read_turns.map(render_read_turn).join("\n\n");
  return { text: `${read_frame_line(frame)}\n\n${header}\n\n${transcript}`, is_error: false };
}

function render_read_turn(read_turn: Read_turn): string {
  return [
    `Turn ${read_turn.turn_number}`,
    `${person_label}: ${escape_shown_in_chat_markers(read_turn.user_prompt.trim())}`,
    read_turn.reply ? render_labelled_line(otis_label, read_turn.reply) : `${otis_label}: ${no_reply_placeholder}`,
  ].join("\n");
}

function read_frame_line(frame: Read_frame): string {
  switch (frame.kind) {
    case "uncapped":
      return uncapped_frame_line;
    case "capped_nothing_cut":
      return capped_nothing_cut_frame_line;
    case "capped_with_cuts": {
      const parts: string[] = [];
      if (frame.title_capped) {
        parts.push(`the title shows only the first ${max_first_prompt_line_length} characters of the first prompt line`);
      }
      const turn_numbers = frame.capped_reply_turn_numbers;
      if (turn_numbers.length === 1) {
        parts.push(`the reply of turn ${turn_numbers[0]} shows only its first ${read_tool_reply_head_length} characters`);
      } else if (turn_numbers.length > 1) {
        parts.push(
          `the replies of turns ${join_as_english_list(turn_numbers.map(String))} show only their first ${read_tool_reply_head_length} characters`,
        );
      }
      return `Capped: ${join_as_english_list(parts)}. The stored conversation is complete. Call again with uncapped: true to see everything whole.`;
    }
  }
}

type Search_frame = { kind: "uncapped" } | { kind: "capped"; listing_cut: boolean; capped_title_count: number };

interface Search_hit {
  conversation: Stored_conversation;
  title: Capped_text;
  match: Conversation_match;
}

function search_conversations(
  snapshot: Conversation_history_snapshot,
  previous: Stored_conversation[],
  query: string,
  mode: unknown,
  case_sensitive: unknown,
  uncapped: unknown,
): Text_tool_result {
  if (!query) return { text: "A query is required.", is_error: true };
  if (!is_search_mode(mode)) {
    return { text: `\`mode\` must be one of ${search_modes.join(", ")}.`, is_error: true };
  }
  if (typeof case_sensitive !== "boolean") {
    return { text: "`case_sensitive` must be true or false.", is_error: true };
  }
  if (typeof uncapped !== "boolean") return uncapped_error;
  const matcher = build_search_matcher(query, mode, case_sensitive);
  if ("error" in matcher) return { text: matcher.error, is_error: true };
  const reading = reading_of(mode, query, case_sensitive);
  const hits: Search_hit[] = [...previous]
    .sort(compare_by_created_at)
    .reverse()
    .flatMap((conversation) => {
      const match = match_conversation(conversation, matcher, uncapped);
      return match === null ? [] : [{ conversation, title: resolve_history_title(conversation, uncapped), match }];
    });
  if (hits.length === 0) {
    return { text: `No previous conversation contains ${reading}.`, is_error: false };
  }
  const listed = uncapped ? hits : hits.slice(0, search_result_cap);
  const frame: Search_frame = uncapped
    ? { kind: "uncapped" }
    : {
        kind: "capped",
        listing_cut: hits.length > listed.length,
        capped_title_count: listed.filter((hit) => hit.title.kind === "capped").length,
      };
  const intro = `${hits.length} ${hits.length === 1 ? "conversation contains" : "conversations contain"} ${reading}:`;
  const listing = listed.map((hit) => render_search_hit(snapshot.categories, hit)).join("\n\n");
  return { text: `${search_frame_line(frame)}\n\n${intro}\n\n${listing}`, is_error: false };
}

function search_frame_line(frame: Search_frame): string {
  switch (frame.kind) {
    case "uncapped":
      return "Uncapped: every matching conversation, every match, and each excerpt is the whole text that contains it.";
    case "capped": {
      const parts = [
        `each conversation shows up to ${excerpts_per_conversation} excerpts, each up to ${excerpt_radius} characters on each side of a match`,
      ];
      if (frame.listing_cut) parts.push(`only the ${search_result_cap} newest matching conversations are listed`);
      if (frame.capped_title_count > 0) parts.push(capped_titles_part(frame.capped_title_count));
      return `Capped: ${join_as_english_list(parts)}. The stored conversations are complete. Search again with uncapped: true to see every match in its whole text.`;
    }
  }
}

function render_search_hit(categories: readonly Stored_conversation_category[], hit: Search_hit): string {
  const { conversation, match } = hit;
  const category = category_name_of(categories, conversation) ?? unsorted_category_label;
  const head = `- [${format_history_date(conversation.created_at)}] ${render_labelled_title(hit.title)} · ${escape_shown_in_chat_markers(category)} · conversation_id: ${conversation.conversation_id} · ${match_count_segment(match)}`;
  return [head, ...match.excerpts.map(render_search_excerpt)].join("\n");
}

function match_count_segment(match: Conversation_match): string {
  const matches = match.match_count === 1 ? "1 match" : `${match.match_count} matches`;
  if (match.excerpt_count <= match.excerpts.length) return matches;
  return `${matches}, ${match.excerpts.length} of ${match.excerpt_count} excerpts shown`;
}

// Continuation lines are indented past the label, so a whole multi-line text stays visibly inside its hit.
function render_search_excerpt(excerpt: Search_excerpt): string {
  const text = escape_shown_in_chat_markers(excerpt.text).split("\n").join("\n    ");
  return `  ${excerpt_source_label(excerpt.source)}: ${text}`;
}

function excerpt_source_label(source: Excerpt_source): string {
  switch (source.kind) {
    case "title":
      return "Title";
    case "summary":
      return "Summary";
    case "prompt":
      return `Turn ${source.turn_number}, ${person_label}`;
    case "reply":
      return `Turn ${source.turn_number}, ${otis_label}`;
  }
}

function reading_of(mode: Search_mode, query: string, case_sensitive: boolean): string {
  let phrase: string;
  switch (mode) {
    case "phrase":
      phrase = `the phrase "${query}"`;
      break;
    case "any_word":
      phrase = `at least one of the words "${query}"`;
      break;
    case "all_words":
      phrase = `all of the words "${query}"`;
      break;
    case "regex":
      phrase = `the regular expression /${query}/`;
      break;
  }
  return `${phrase} (${case_sensitive ? "case-sensitive" : "case-insensitive"})`;
}

function capped_titles_part(capped_title_count: number): string {
  return capped_title_count === 1
    ? `1 title shows only the first ${max_first_prompt_line_length} characters of its first prompt line`
    : `${capped_title_count} titles show only the first ${max_first_prompt_line_length} characters of their first prompt line`;
}

function render_labelled_title(title: Capped_text): string {
  if (title.kind === "whole") return escape_shown_in_chat_markers(title.text);
  return `(${capped_length_note(title)}) ${escape_shown_in_chat_markers(title.head)}…`;
}

function render_labelled_line(label: string, capped: Capped_text): string {
  if (capped.kind === "whole") return `${label}: ${escape_shown_in_chat_markers(capped.text)}`;
  return `${label} (${capped_length_note(capped)}): ${escape_shown_in_chat_markers(capped.head)}…`;
}

function join_as_english_list(items: readonly string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

interface Match_span {
  start: number;
  length: number;
}

// A token matcher runs over one already-collapsed text and reports every span it finds in that text, in ascending order.
type Token_matcher = (text: string) => Match_span[];

export interface Search_matcher {
  readonly token_matchers: readonly Token_matcher[];
  readonly needs_every_token: boolean;
}

export function build_search_matcher(
  query: string,
  mode: Search_mode,
  case_sensitive: boolean,
): Search_matcher | { error: string } {
  switch (mode) {
    case "phrase":
      return { token_matchers: [substring_token_matcher(query, case_sensitive)], needs_every_token: false };
    case "any_word":
      return {
        token_matchers: query.split(/\s+/).map((word) => substring_token_matcher(word, case_sensitive)),
        needs_every_token: false,
      };
    case "all_words":
      return {
        token_matchers: query.split(/\s+/).map((word) => substring_token_matcher(word, case_sensitive)),
        needs_every_token: true,
      };
    case "regex": {
      try {
        const pattern = new RegExp(query, case_sensitive ? "g" : "gi");
        return { token_matchers: [regex_token_matcher(pattern)], needs_every_token: false };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { error: `Invalid regular expression: ${message}` };
      }
    }
  }
}

function substring_token_matcher(word: string, case_sensitive: boolean): Token_matcher {
  const needle = case_sensitive ? word : word.toLowerCase();
  return (text) => {
    const haystack = case_sensitive ? text : text.toLowerCase();
    const spans: Match_span[] = [];
    let from = 0;
    while (true) {
      const at = haystack.indexOf(needle, from);
      if (at === -1) break;
      spans.push({ start: at, length: needle.length });
      from = at + needle.length;
    }
    return spans;
  };
}

// matchAll advances past a zero-length match by itself, so a pattern that can match empty cannot loop; such a match is skipped, since it has no excerpt to show.
function regex_token_matcher(pattern: RegExp): Token_matcher {
  return (text) => {
    const spans: Match_span[] = [];
    for (const match of text.matchAll(pattern)) {
      if (match.index === undefined || match[0].length === 0) continue;
      spans.push({ start: match.index, length: match[0].length });
    }
    return spans;
  };
}

export type Excerpt_source =
  | { kind: "title" }
  | { kind: "summary" }
  | { kind: "prompt"; turn_number: number }
  | { kind: "reply"; turn_number: number };

export interface Search_excerpt {
  source: Excerpt_source;
  text: string;
}

export interface Conversation_match {
  match_count: number;
  excerpts: Search_excerpt[];
  // Every distinct excerpt the matches produce; larger than excerpts.length only when the excerpt cap cut the list.
  excerpt_count: number;
}

interface Scanned_text {
  source: Excerpt_source;
  text: string;
}

// Turn numbers are 1-based positions in conversation.turns, the same numbers the read tool shows.
function scanned_texts_of(conversation: Stored_conversation): Scanned_text[] {
  return [
    { source: { kind: "title" }, text: conversation.title ?? "" },
    { source: { kind: "summary" }, text: conversation.summary ?? "" },
    ...conversation.turns.flatMap((turn, index): Scanned_text[] => [
      { source: { kind: "prompt", turn_number: index + 1 }, text: turn.user_prompt },
      { source: { kind: "reply", turn_number: index + 1 }, text: reply_text_of_transcript(turn.messages ?? []) },
    ]),
  ];
}

// Every text is scanned in full for every token before any excerpt is chosen, so the choice below depends only on round-robin order across tokens, never on where the scan happened to stop.
export function match_conversation(
  conversation: Stored_conversation,
  matcher: Search_matcher,
  uncapped: boolean,
): Conversation_match | null {
  const texts = scanned_texts_of(conversation);
  const collapsed_texts = texts.map((scanned) => scanned.text.replace(/\s+/g, " ").trim());
  const spans_per_token: { text_index: number; span: Match_span }[][] = matcher.token_matchers.map(() => []);
  collapsed_texts.forEach((collapsed, text_index) => {
    matcher.token_matchers.forEach((token_matcher, token_index) => {
      for (const span of token_matcher(collapsed)) {
        spans_per_token[token_index].push({ text_index, span });
      }
    });
  });
  const qualifies = matcher.needs_every_token
    ? spans_per_token.every((spans) => spans.length > 0)
    : spans_per_token.some((spans) => spans.length > 0);
  if (!qualifies) return null;

  const all_spans = spans_per_token.flat();
  const match_count = new Set(all_spans.map(({ text_index, span }) => `${text_index}:${span.start}:${span.length}`)).size;

  if (uncapped) {
    const matching_text_indexes = new Set(all_spans.map(({ text_index }) => text_index));
    const excerpts = texts
      .filter((_, text_index) => matching_text_indexes.has(text_index))
      .map((scanned) => ({ source: scanned.source, text: scanned.text.trim() }));
    return { match_count, excerpts, excerpt_count: excerpts.length };
  }

  const candidates = new Map<string, Search_excerpt>();
  for (let round = 0; ; round++) {
    let some_list_had_entry = false;
    for (const spans of spans_per_token) {
      const entry = spans[round];
      if (!entry) continue;
      some_list_had_entry = true;
      const text = excerpt_around(collapsed_texts[entry.text_index], entry.span.start, entry.span.length);
      const key = `${entry.text_index}:${text}`;
      if (!candidates.has(key)) candidates.set(key, { source: texts[entry.text_index].source, text });
    }
    if (!some_list_had_entry) break;
  }
  const all_excerpts = [...candidates.values()];
  return {
    match_count,
    excerpts: all_excerpts.slice(0, excerpts_per_conversation),
    excerpt_count: all_excerpts.length,
  };
}

function excerpt_around(text: string, at: number, match_length: number): string {
  const start = Math.max(0, at - excerpt_radius);
  const end = Math.min(text.length, at + match_length + excerpt_radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}
