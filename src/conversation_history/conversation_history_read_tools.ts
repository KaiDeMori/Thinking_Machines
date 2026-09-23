import type { Text_tool_result, Tool_dispatch } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { escape_shown_in_chat_markers } from "../otis/shown_in_chat";
import type { Tool_bundle } from "../otis/tool_composition";
import { reply_text_of_transcript } from "../otis/transcript_text";
import type { Turn_write_set } from "../otis/turn_write_set";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";
import { render_abbreviated_transcript } from "./abbreviated_transcript";
import { history_title_of, render_conversation_history_overview } from "./conversation_history_overview";
import {
  previous_conversations_of,
  type Conversation_history_snapshot,
} from "./conversation_history_snapshot";
import { format_history_date } from "./history_date";

export const conversation_history_overview_tool_name = "conversation_history_overview";
export const conversation_history_read_tool_name = "conversation_history_read";
export const conversation_history_search_tool_name = "conversation_history_search";

// Decided by testing: how much of each reply the read tool returns, and how many matches a search lists.
export const read_tool_reply_head_length = 800;
export const search_result_cap = 20;
const excerpts_per_conversation = 3;
const excerpt_radius = 60;
const unsorted_category_label = "unsorted";

export const search_modes = ["phrase", "any_word", "all_words", "regex"] as const;
export type Search_mode = (typeof search_modes)[number];

function is_search_mode(value: unknown): value is Search_mode {
  return typeof value === "string" && (search_modes as readonly string[]).includes(value);
}

const no_tool_input = { type: "object", additionalProperties: false, properties: {}, required: [] } as const;

// No prose layer stands behind these: the descriptions alone carry when to reach for them.
export const conversation_history_read_tools: Tool[] = [
  {
    name: conversation_history_overview_tool_name,
    description:
      "See the shelf of the person's previous conversations with you: every category with its conversations — " +
      "date, title, summary, and conversation_id — then the unsorted ones by date and first line. The conversation " +
      "you are in is not on it. Reach for this when they refer back to something you talked about before, or when " +
      "what you have already covered together would change your reply. It is quick, and the person sees nothing of it.",
    strict: true,
    input_schema: { ...no_tool_input },
  },
  {
    name: conversation_history_read_tool_name,
    description:
      "Read one previous conversation by its conversation_id: its date, title, and category, then the transcript — " +
      "every prompt whole, each of your replies cut to its opening. Find the id through the overview or the search.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { conversation_id: { type: "string" } },
      required: ["conversation_id"],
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
      "conversation_id, and short excerpts around the matches. For the moments when the overview alone does not say " +
      "where something was said.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: { type: "string" },
        mode: { type: "string", enum: search_modes },
        case_sensitive: { type: "boolean" },
      },
      required: ["query", "mode", "case_sensitive"],
    },
  },
];

export function evaluate_conversation_history_read_tool(
  snapshot: Conversation_history_snapshot,
  tool_use: Tool_use_block,
): Text_tool_result {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const previous = previous_conversations_of(snapshot);
  switch (tool_use.name) {
    case conversation_history_overview_tool_name:
      return { text: render_conversation_history_overview(previous, snapshot.categories), is_error: false };
    case conversation_history_read_tool_name:
      return read_conversation(
        snapshot,
        previous,
        typeof input.conversation_id === "string" ? input.conversation_id.trim() : "",
      );
    case conversation_history_search_tool_name:
      return search_conversations(
        snapshot,
        previous,
        typeof input.query === "string" ? input.query.trim() : "",
        input.mode,
        input.case_sensitive,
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

function read_conversation(
  snapshot: Conversation_history_snapshot,
  previous: Stored_conversation[],
  conversation_id: string,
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
  const summary = (conversation.summary ?? "").trim();
  const header = [
    `Date: ${format_history_date(conversation.created_at)}`,
    `Title: ${escape_shown_in_chat_markers(history_title_of(conversation))}`,
    `Category: ${escape_shown_in_chat_markers(category_name_of(snapshot.categories, conversation) ?? unsorted_category_label)}`,
    summary ? `Summary: ${escape_shown_in_chat_markers(summary)}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
  return {
    text: `${header}\n\n${render_abbreviated_transcript(conversation, read_tool_reply_head_length)}`,
    is_error: false,
  };
}

interface Search_hit {
  conversation: Stored_conversation;
  excerpts: string[];
}

function search_conversations(
  snapshot: Conversation_history_snapshot,
  previous: Stored_conversation[],
  query: string,
  mode: unknown,
  case_sensitive: unknown,
): Text_tool_result {
  if (!query) return { text: "A query is required.", is_error: true };
  if (!is_search_mode(mode)) {
    return { text: `\`mode\` must be one of ${search_modes.join(", ")}.`, is_error: true };
  }
  if (typeof case_sensitive !== "boolean") {
    return { text: "`case_sensitive` must be true or false.", is_error: true };
  }
  const matcher = build_search_matcher(query, mode, case_sensitive);
  if ("error" in matcher) return { text: matcher.error, is_error: true };
  const reading = reading_of(mode, query, case_sensitive);
  const hits: Search_hit[] = [...previous]
    .sort(compare_by_created_at)
    .reverse()
    .flatMap((conversation) => {
      const excerpts = match_conversation(conversation, matcher);
      return excerpts === null ? [] : [{ conversation, excerpts }];
    });
  if (hits.length === 0) {
    return { text: `No previous conversation contains ${reading}.`, is_error: false };
  }
  const shown = hits.slice(0, search_result_cap);
  const intro =
    hits.length > shown.length
      ? `${hits.length} conversations contain ${reading}; the ${shown.length} newest are listed. Narrow the query for the rest.`
      : `${hits.length} ${hits.length === 1 ? "conversation contains" : "conversations contain"} ${reading}:`;
  const listing = shown.map((hit) => render_search_hit(snapshot.categories, hit)).join("\n\n");
  return { text: `${intro}\n\n${listing}`, is_error: false };
}

function render_search_hit(categories: readonly Stored_conversation_category[], hit: Search_hit): string {
  const { conversation } = hit;
  const category = category_name_of(categories, conversation) ?? unsorted_category_label;
  const head = `- [${format_history_date(conversation.created_at)}] ${escape_shown_in_chat_markers(history_title_of(conversation))} · ${escape_shown_in_chat_markers(category)} · conversation_id: ${conversation.conversation_id}`;
  return [head, ...hit.excerpts.map((excerpt) => `  ${escape_shown_in_chat_markers(excerpt)}`)].join("\n");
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

// Every text is scanned in full for every token before any excerpt is chosen, so the choice below depends only on round-robin order across tokens, never on where the scan happened to stop.
export function match_conversation(conversation: Stored_conversation, matcher: Search_matcher): string[] | null {
  const texts = [
    conversation.title ?? "",
    conversation.summary ?? "",
    ...conversation.turns.flatMap((turn) => [turn.user_prompt, reply_text_of_transcript(turn.messages ?? [])]),
  ];
  const spans_per_token: { collapsed: string; span: Match_span }[][] = matcher.token_matchers.map(() => []);
  for (const text of texts) {
    const collapsed = text.replace(/\s+/g, " ").trim();
    matcher.token_matchers.forEach((token_matcher, index) => {
      for (const span of token_matcher(collapsed)) {
        spans_per_token[index].push({ collapsed, span });
      }
    });
  }
  const qualifies = matcher.needs_every_token
    ? spans_per_token.every((spans) => spans.length > 0)
    : spans_per_token.some((spans) => spans.length > 0);
  if (!qualifies) return null;
  const excerpts = new Set<string>();
  for (let round = 0; excerpts.size < excerpts_per_conversation; round++) {
    let some_list_had_entry = false;
    for (const spans of spans_per_token) {
      if (excerpts.size >= excerpts_per_conversation) break;
      const entry = spans[round];
      if (!entry) continue;
      some_list_had_entry = true;
      excerpts.add(excerpt_around(entry.collapsed, entry.span.start, entry.span.length));
    }
    if (!some_list_had_entry) break;
  }
  return [...excerpts];
}

function excerpt_around(text: string, at: number, match_length: number): string {
  const start = Math.max(0, at - excerpt_radius);
  const end = Math.min(text.length, at + match_length + excerpt_radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}
