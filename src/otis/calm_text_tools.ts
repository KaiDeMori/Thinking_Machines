import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Online_model_id } from "../anthropic/anthropic_models";
import type { Message_param, Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { category_name_of } from "../conversation_history/conversation_history_read_tools";
import {
  previous_conversations_of,
  type Conversation_history_snapshot,
} from "../conversation_history/conversation_history_snapshot";
import { format_history_date } from "../conversation_history/history_date";
import { full_first_prompt_line_of } from "../conversation_history/shelf";
import type { Stored_conversation } from "../storage/conversation_store";
import {
  calm_find,
  calm_read,
  calm_replace,
  calm_toc,
  calm_write,
  compile_calm_pattern,
  find_calm_chapter,
  grep_matching_lines,
  grep_texts_limit,
  grep_what,
  index_calm_text,
  type Calm_chapter,
  type Calm_text_index,
} from "./calm_text";
import { escape_on_screen_markers } from "./on_screen";
import { evaluate_read_otis_manual } from "./otis_manual_tool";
import { online_realm_is_coupled } from "./realm_tools";
import type { Tool_bundle } from "./tool_composition";
import { reply_text_of_transcript } from "./transcript_text";
import type { Turn_write_set } from "./turn_write_set";
import { fetch_web_page } from "./web_fetch_tool";

export const calm_text_kinds = ["manual", "notebook_page", "person_information", "conversation", "web_page"] as const;
export type Calm_text_kind = (typeof calm_text_kinds)[number];

export const calm_grep_scopes = [...calm_text_kinds, "conversations", "notebook"] as const;
export type Calm_grep_scope = (typeof calm_grep_scopes)[number];

export const calm_grep_zooms = ["count", "where", "what"] as const;

export const calm_md_toc_tool_name = "calm_md_toc";
export const calm_md_read_tool_name = "calm_md_read";
export const calm_md_find_tool_name = "calm_md_find";
export const calm_md_write_tool_name = "calm_md_write";
export const calm_md_replace_tool_name = "calm_md_replace";
export const calm_grep_tool_name = "calm_grep";

const text_naming =
  "The text is named by kind and key as flow_stream names it: for notebook_page the page's exact title, for conversation the conversation_id of a previous conversation, for web_page the full URL, for manual and person_information null.";

const titles_description =
  "A title path names a chapter: its own title last, with as many parent titles before it as it takes to be the only one, or the one entry '@3' with the number the toc shows.";

const kind_property = { type: "string", enum: calm_text_kinds } as const;
const key_property = { anyOf: [{ type: "string" }, { type: "null" }], description: text_naming } as const;
const titles_property = { type: "array", items: { type: "string" }, description: titles_description } as const;
const optional_titles_property = {
  anyOf: [{ type: "array", items: { type: "string" } }, { type: "null" }],
  description: `${titles_description} Null for the whole text.`,
} as const;

export const calm_text_tools: Tool[] = [
  {
    name: calm_md_toc_tool_name,
    description:
      "The chapters of a text at a glance: each with its @number, its heading and its weight in words, so you read one chapter instead of the whole text. With titles, the toc of that chapter and what is inside it.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { kind: kind_property, key: key_property, titles: optional_titles_property },
      required: ["kind", "key", "titles"],
    },
  },
  {
    name: calm_md_read_tool_name,
    description: "Read one chapter of a text, its heading line included, as it stands.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { kind: kind_property, key: key_property, titles: titles_property },
      required: ["kind", "key", "titles"],
    },
  },
  {
    name: calm_md_find_tool_name,
    description:
      "Where a word comes up in a text: each hit with its chapter and a few words around it. A word that starts with the given word counts, in any case. With titles, one chapter is searched.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        kind: kind_property,
        key: key_property,
        word: { type: "string" },
        titles: optional_titles_property,
      },
      required: ["kind", "key", "word", "titles"],
    },
  },
  {
    name: calm_md_write_tool_name,
    description:
      "Replace one chapter of a notebook page, or of your read of the person, with chapter: the whole chapter in the shape calm_md_read gives it, heading line first. Nothing outside the chapter changes.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { kind: kind_property, key: key_property, titles: titles_property, chapter: { type: "string" } },
      required: ["kind", "key", "titles", "chapter"],
    },
  },
  {
    name: calm_md_replace_tool_name,
    description:
      "Fix one piece of a chapter of a notebook page, or of your read of the person: old_text has to occur exactly once in the chapter and becomes new_text. An empty new_text deletes it, and its line when it was the whole line. Nothing else changes.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        kind: kind_property,
        key: key_property,
        titles: titles_property,
        old_text: { type: "string" },
        new_text: { type: "string" },
      },
      required: ["kind", "key", "titles", "old_text", "new_text"],
    },
  },
  {
    name: calm_grep_tool_name,
    description:
      "Whether, where and what a pattern says, zoomed: count answers how many lines in how many texts, where lists each text with its matching line numbers, what shows the matching lines of one text. The pattern is a JavaScript regular expression. kind names one text as the calm_md tools do, or conversations for every previous conversation, or notebook for every page.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        zoom: { type: "string", enum: calm_grep_zooms },
        pattern: { type: "string" },
        case_sensitive: { type: "boolean" },
        kind: { type: "string", enum: calm_grep_scopes },
        key: key_property,
      },
      required: ["zoom", "pattern", "case_sensitive", "kind", "key"],
    },
  },
];

interface Named_text {
  name: string;
  text: string;
}

type Text_lookup = { kind: "text"; text: string } | { kind: "refused"; text: string };

interface Calm_text_reader {
  read_text(kind: Calm_text_kind, key: string, conversation_so_far: readonly Message_param[]): Promise<Text_lookup>;
  read_scope(scope: Calm_grep_scope, key: string, conversation_so_far: readonly Message_param[]): Promise<Named_text[] | { refused: string }>;
}

function text_name(kind: Calm_text_kind, key: string): string {
  return key === "" ? kind : `${kind} ${key}`;
}

function render_conversation_text(snapshot: Conversation_history_snapshot, conversation: Stored_conversation): string {
  const title = (conversation.title ?? "").trim() || full_first_prompt_line_of(conversation);
  const summary = (conversation.summary ?? "").trim();
  const header = [
    `# ${escape_on_screen_markers(title)}`,
    "",
    `Date: ${format_history_date(conversation.created_at)}`,
    `Category: ${escape_on_screen_markers(category_name_of(snapshot.categories, conversation) ?? "unsorted")}`,
    summary ? `Summary: ${escape_on_screen_markers(summary)}` : null,
  ].filter((line): line is string => line !== null);
  const turns = conversation.turns
    .map((turn, index) => ({ turn, turn_number: index + 1 }))
    .filter(({ turn }) => turn.user_prompt.trim().length > 0)
    .map(({ turn, turn_number }) =>
      [
        `## Turn ${turn_number}`,
        `Person: ${escape_on_screen_markers(turn.user_prompt.trim())}`,
        `Otis: ${escape_on_screen_markers(reply_text_of_transcript(turn.messages))}`,
      ].join("\n"),
    );
  return [header.join("\n"), ...turns].join("\n\n");
}

function create_calm_text_reader(
  active_conversation_id: string,
  write_set: Turn_write_set,
  api_key: string,
  model: Online_model_id,
): Calm_text_reader {
  const web_pages = new Map<string, Text_lookup>();
  const conversation_texts = new Map<string, string>();

  async function read_conversation(conversation_id: string): Promise<Text_lookup> {
    if (conversation_id === active_conversation_id) {
      return { kind: "refused", text: "That id is this very conversation, which is not on the shelf yet." };
    }
    const snapshot = await write_set.read_history_snapshot(active_conversation_id);
    const conversation = previous_conversations_of(snapshot).find(
      (candidate) => candidate.conversation_id === conversation_id,
    );
    if (!conversation) {
      return {
        kind: "refused",
        text: `No previous conversation with the id '${conversation_id}'. The overview lists every previous conversation with its id.`,
      };
    }
    return { kind: "text", text: conversation_text(snapshot, conversation) };
  }

  function conversation_text(snapshot: Conversation_history_snapshot, conversation: Stored_conversation): string {
    const cached = conversation_texts.get(conversation.conversation_id);
    if (cached !== undefined) return cached;
    const text = render_conversation_text(snapshot, conversation);
    conversation_texts.set(conversation.conversation_id, text);
    return text;
  }

  async function read_web_page(url: string, conversation_so_far: readonly Message_param[]): Promise<Text_lookup> {
    if (!online_realm_is_coupled()) return { kind: "refused", text: "Online mode is off." };
    const cached = web_pages.get(url);
    if (cached) return cached;
    const page = await fetch_web_page(api_key, model, url, conversation_so_far);
    const lookup: Text_lookup = page.is_error ? { kind: "refused", text: page.text } : { kind: "text", text: page.text };
    web_pages.set(url, lookup);
    return lookup;
  }

  async function read_text(
    kind: Calm_text_kind,
    key: string,
    conversation_so_far: readonly Message_param[],
  ): Promise<Text_lookup> {
    switch (kind) {
      case "manual":
        return { kind: "text", text: evaluate_read_otis_manual().text };
      case "person_information":
        return { kind: "text", text: await write_set.read_person_information() };
      case "notebook_page": {
        if (key === "") return { kind: "refused", text: "A notebook page needs its title as the key." };
        const pages = await write_set.read_notebook_pages();
        if (!Object.hasOwn(pages, key)) return { kind: "refused", text: `There is no notebook page titled '${key}'.` };
        return { kind: "text", text: pages[key]! };
      }
      case "conversation":
        if (key === "") return { kind: "refused", text: "A conversation needs its conversation_id as the key." };
        return read_conversation(key);
      case "web_page":
        if (key === "") return { kind: "refused", text: "A web page needs its URL as the key." };
        return read_web_page(key, conversation_so_far);
    }
  }

  async function read_scope(
    scope: Calm_grep_scope,
    key: string,
    conversation_so_far: readonly Message_param[],
  ): Promise<Named_text[] | { refused: string }> {
    if (scope === "conversations") {
      const snapshot = await write_set.read_history_snapshot(active_conversation_id);
      return previous_conversations_of(snapshot).map((conversation) => ({
        name: text_name("conversation", conversation.conversation_id),
        text: conversation_text(snapshot, conversation),
      }));
    }
    if (scope === "notebook") {
      const pages = await write_set.read_notebook_pages();
      return Object.entries(pages).map(([title, text]) => ({ name: text_name("notebook_page", title), text }));
    }
    const lookup = await read_text(scope, key, conversation_so_far);
    if (lookup.kind === "refused") return { refused: lookup.text };
    return [{ name: text_name(scope, key), text: lookup.text }];
  }

  return { read_text, read_scope };
}

function input_string(input: Record<string, unknown>, name: string): string {
  const value = input[name];
  return typeof value === "string" ? value : "";
}

function input_titles(input: Record<string, unknown>): string[] | null {
  const value = input.titles;
  if (!Array.isArray(value)) return null;
  return value.filter((entry): entry is string => typeof entry === "string").map((entry) => entry.trim());
}

function is_text_kind(value: unknown): value is Calm_text_kind {
  return typeof value === "string" && (calm_text_kinds as readonly string[]).includes(value);
}

function is_grep_scope(value: unknown): value is Calm_grep_scope {
  return typeof value === "string" && (calm_grep_scopes as readonly string[]).includes(value);
}

function refused(text: string): Text_tool_result {
  return { text, is_error: true };
}

function scoped_chapter(index: Calm_text_index, titles: string[] | null): Calm_chapter | null | Text_tool_result {
  if (titles === null || titles.length === 0) return null;
  const lookup = find_calm_chapter(index, titles);
  return lookup.kind === "found" ? lookup.chapter : refused(lookup.text);
}

function is_tool_result(value: unknown): value is Text_tool_result {
  return typeof value === "object" && value !== null && "is_error" in value;
}

async function write_text_back(
  kind: Calm_text_kind,
  key: string,
  text: string,
  write_set: Turn_write_set,
): Promise<Text_tool_result | null> {
  switch (kind) {
    case "notebook_page":
      await write_set.apply_notebook_effect({ kind: "write", page_title: key, content: text });
      return null;
    case "person_information":
      await write_set.write_person_information(text);
      return null;
    case "manual":
      return refused("The manual is read-only.");
    case "conversation":
      return refused("A previous conversation is read-only.");
    case "web_page":
      return refused("A web page is read-only.");
  }
}

export async function evaluate_calm_text_tool(
  tool_use: Tool_use_block,
  reader: Calm_text_reader,
  write_set: Turn_write_set,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  if (tool_use.name === calm_grep_tool_name) return evaluate_calm_grep(input, reader, conversation_so_far);

  if (!is_text_kind(input.kind)) {
    return refused(`There is no kind '${String(input.kind)}'. The kinds are: ${calm_text_kinds.join(", ")}.`);
  }
  const kind = input.kind;
  const key = input_string(input, "key").trim();
  const lookup = await reader.read_text(kind, key, conversation_so_far);
  if (lookup.kind === "refused") return refused(lookup.text);
  const index = index_calm_text(lookup.text);
  const titles = input_titles(input);

  switch (tool_use.name) {
    case calm_md_toc_tool_name: {
      const scope = scoped_chapter(index, titles);
      if (is_tool_result(scope)) return scope;
      return { text: calm_toc(index, scope), is_error: false };
    }
    case calm_md_read_tool_name: {
      const found = find_calm_chapter(index, titles ?? []);
      if (found.kind === "refused") return refused(found.text);
      return { text: calm_read(index, found.chapter), is_error: false };
    }
    case calm_md_find_tool_name: {
      const scope = scoped_chapter(index, titles);
      if (is_tool_result(scope)) return scope;
      return { text: calm_find(index, input_string(input, "word"), scope), is_error: false };
    }
    case calm_md_write_tool_name:
    case calm_md_replace_tool_name: {
      const found = find_calm_chapter(index, titles ?? []);
      if (found.kind === "refused") return refused(found.text);
      const change =
        tool_use.name === calm_md_write_tool_name
          ? calm_write(index, found.chapter, input_string(input, "chapter"))
          : calm_replace(index, found.chapter, input_string(input, "old_text"), input_string(input, "new_text"));
      if (change.kind === "refused") return refused(change.text);
      const not_writable = await write_text_back(kind, key, change.text, write_set);
      if (not_writable) return not_writable;
      return { text: change.result, is_error: false };
    }
    default:
      return refused(`Unknown tool '${tool_use.name}'.`);
  }
}

async function evaluate_calm_grep(
  input: Record<string, unknown>,
  reader: Calm_text_reader,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  if (!is_grep_scope(input.kind)) {
    return refused(`There is no kind '${String(input.kind)}'. The kinds are: ${calm_grep_scopes.join(", ")}.`);
  }
  if (typeof input.case_sensitive !== "boolean") return refused("`case_sensitive` must be true or false.");
  const pattern = compile_calm_pattern(input_string(input, "pattern"), input.case_sensitive);
  if ("error" in pattern) return refused(pattern.error);
  const texts = await reader.read_scope(input.kind, input_string(input, "key").trim(), conversation_so_far);
  if ("refused" in texts) return refused(texts.refused);

  const hits = texts
    .map((named) => ({ named, lines: grep_matching_lines(index_calm_text(named.text).lines, pattern) }))
    .filter((hit) => hit.lines.length > 0);

  switch (input.zoom) {
    case "count": {
      if (hits.length === 0) return { text: "nowhere", is_error: false };
      const line_count = hits.reduce((sum, hit) => sum + hit.lines.length, 0);
      return { text: `${line_count} lines in ${hits.length} texts`, is_error: false };
    }
    case "where": {
      if (hits.length === 0) return { text: "nowhere", is_error: false };
      const listed = hits.slice(0, grep_texts_limit).map((hit) => {
        const numbers = hit.lines.slice(0, 10).join(",");
        const more = hit.lines.length > 10 ? ` and ${hit.lines.length - 10} more` : "";
        return `${hit.named.name}:${numbers}${more}`;
      });
      if (hits.length > listed.length) listed.push(`and ${hits.length - listed.length} more`);
      return { text: listed.join("\n"), is_error: false };
    }
    case "what": {
      if (texts.length !== 1) return refused("what reads one text: name it by kind and key.");
      const shown = grep_what(index_calm_text(texts[0]!.text).lines, pattern);
      return { text: shown.length === 0 ? "nowhere" : shown.join("\n"), is_error: false };
    }
    default:
      return refused(`There is no zoom '${String(input.zoom)}'. The zooms are: ${calm_grep_zooms.join(", ")}.`);
  }
}

export function calm_text_tool_bundle(
  active_conversation_id: string,
  write_set: Turn_write_set,
  api_key: string,
  model: Online_model_id,
): Tool_bundle {
  const reader = create_calm_text_reader(active_conversation_id, write_set, api_key, model);
  return {
    tools: calm_text_tools,
    dispatch: async (tool_use, conversation_so_far = []) =>
      evaluate_calm_text_tool(tool_use, reader, write_set, conversation_so_far),
  };
}
