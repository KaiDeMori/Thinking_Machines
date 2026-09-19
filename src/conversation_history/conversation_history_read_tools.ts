import type { Text_tool_result, Tool_dispatch } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { escape_shown_in_chat_markers } from "../otis/shown_in_chat";
import type { Tool_bundle } from "../otis/tool_composition";
import { reply_text_of_transcript } from "../otis/transcript_text";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import { compare_by_created_at, type Stored_conversation } from "../storage/conversation_store";
import { render_abbreviated_transcript } from "./abbreviated_transcript";
import { history_title_of, render_conversation_history_overview } from "./conversation_history_overview";
import {
  previous_conversations_of,
  read_conversation_history_snapshot,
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
      "Search every previous conversation for a phrase, case-insensitively, across titles, summaries, prompts, and " +
      "your replies. Each match comes back with its date, title, category, conversation_id, and short excerpts " +
      "around the phrase. For the 'we talked about this before' moments when the overview alone does not say where.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { query: { type: "string" } },
      required: ["query"],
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
      return search_conversations(snapshot, previous, typeof input.query === "string" ? input.query.trim() : "");
    default:
      return { text: `Unknown tool '${tool_use.name}'.`, is_error: true };
  }
}

export function create_conversation_history_read_dispatch(user_id: string, active_conversation_id: string): Tool_dispatch {
  return async (tool_use) =>
    evaluate_conversation_history_read_tool(
      await read_conversation_history_snapshot(user_id, active_conversation_id),
      tool_use,
    );
}

export function conversation_history_read_tool_bundle(user_id: string, active_conversation_id: string): Tool_bundle {
  return {
    tools: conversation_history_read_tools,
    dispatch: create_conversation_history_read_dispatch(user_id, active_conversation_id),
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
): Text_tool_result {
  if (!query) return { text: "A query is required.", is_error: true };
  const hits: Search_hit[] = [...previous]
    .sort(compare_by_created_at)
    .reverse()
    .map((conversation) => ({ conversation, excerpts: find_excerpts(conversation, query) }))
    .filter((hit) => hit.excerpts.length > 0);
  if (hits.length === 0) {
    return { text: `Nothing in the previous conversations matches "${query}".`, is_error: false };
  }
  const shown = hits.slice(0, search_result_cap);
  const intro =
    hits.length > shown.length
      ? `${hits.length} conversations match "${query}"; the ${shown.length} newest are listed. Narrow the query for the rest.`
      : `${hits.length} ${hits.length === 1 ? "conversation matches" : "conversations match"} "${query}":`;
  const listing = shown.map((hit) => render_search_hit(snapshot.categories, hit)).join("\n\n");
  return { text: `${intro}\n\n${listing}`, is_error: false };
}

function render_search_hit(categories: readonly Stored_conversation_category[], hit: Search_hit): string {
  const { conversation } = hit;
  const category = category_name_of(categories, conversation) ?? unsorted_category_label;
  const head = `- [${format_history_date(conversation.created_at)}] ${escape_shown_in_chat_markers(history_title_of(conversation))} · ${escape_shown_in_chat_markers(category)} · conversation_id: ${conversation.conversation_id}`;
  return [head, ...hit.excerpts.map((excerpt) => `  ${escape_shown_in_chat_markers(excerpt)}`)].join("\n");
}

// The phrase is matched case-insensitively over every text of the conversation, in the order title, summary, first prompt line, then each turn's prompt and reply; the same excerpt never repeats.
export function find_excerpts(conversation: Stored_conversation, query: string): string[] {
  const wanted = query.toLowerCase();
  if (!wanted) return [];
  const texts = [
    conversation.title ?? "",
    conversation.summary ?? "",
    conversation.first_prompt_line,
    ...conversation.turns.flatMap((turn) => [turn.user_prompt, reply_text_of_transcript(turn.messages ?? [])]),
  ];
  const excerpts = new Set<string>();
  for (const text of texts) {
    const collapsed = text.replace(/\s+/g, " ").trim();
    const haystack = collapsed.toLowerCase();
    let from = 0;
    while (excerpts.size < excerpts_per_conversation) {
      const at = haystack.indexOf(wanted, from);
      if (at === -1) break;
      excerpts.add(excerpt_around(collapsed, at, wanted.length));
      from = at + wanted.length;
    }
    if (excerpts.size >= excerpts_per_conversation) break;
  }
  return [...excerpts];
}

function excerpt_around(text: string, at: number, match_length: number): string {
  const start = Math.max(0, at - excerpt_radius);
  const end = Math.min(text.length, at + match_length + excerpt_radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}
