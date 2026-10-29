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
import { parse_calm_line } from "./calm_line";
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

export const calm_md_tool_name = "calm_md";
export const calm_grep_tool_name = "calm_grep";

export const calm_md_verbs = ["toc", "read", "find", "write", "replace"] as const;
export const calm_grep_zooms = ["count", "where", "what"] as const;

// The caller name follows the version of the code execution tool the app declares (anthropic_models.ts).
export const calm_tool_callers = ["direct", "code_execution_20260521"] as const;

const calm_md_description =
  "Read and change a text by its chapters. One line: `toc <text> [title ...]`, `read <text> <title> ...`, `find <text> <word> [title ...]`, `write <text> <title> ...` with the chapter after a line break, `replace <text> <title> ... <old_text> <new_text>`. A text is `manual`, `person`, `notebook/<page title>`, `conversation/<conversation_id>` or a URL; a word with a space is in double quotes.";

const calm_grep_description =
  "Whether, where and what a pattern says in a text or in many. One line: `count <pattern> <scope>`, `where <pattern> <scope>`, `what <pattern> <text>`. The pattern is a JavaScript regular expression in double quotes when it has a space; a scope is a text, or `conversations` for every previous conversation, or `notebook` for every page.";

export const calm_text_tools: Tool[] = [
  {
    name: calm_md_tool_name,
    description: calm_md_description,
    allowed_callers: [...calm_tool_callers],
    input_schema: {
      type: "object",
      properties: { [calm_md_tool_name]: { type: "string" } },
      required: [calm_md_tool_name],
    },
  },
  {
    name: calm_grep_tool_name,
    description: calm_grep_description,
    allowed_callers: [...calm_tool_callers],
    input_schema: {
      type: "object",
      properties: { [calm_grep_tool_name]: { type: "string" } },
      required: [calm_grep_tool_name],
    },
  },
];

// How a text is spelled in a line: one word, the kind as its first path segment and the key as the rest, a URL standing alone.
type Text_address =
  | { kind: "manual" }
  | { kind: "person" }
  | { kind: "notebook"; page_title: string }
  | { kind: "conversation"; conversation_id: string }
  | { kind: "web"; url: string };

type Scope_address = Text_address | { kind: "conversations" } | { kind: "notebook_all" };

function parse_text_address(word: string): Text_address | { refused: string } {
  if (word === "manual") return { kind: "manual" };
  if (word === "person") return { kind: "person" };
  if (/^https?:\/\//.test(word)) return { kind: "web", url: word };
  const slash = word.indexOf("/");
  const kind = slash === -1 ? word : word.slice(0, slash);
  const key = slash === -1 ? "" : word.slice(slash + 1);
  if (kind === "notebook") {
    if (key === "") return { refused: "A notebook page is named notebook/<page title>." };
    return { kind: "notebook", page_title: key };
  }
  if (kind === "conversation") {
    if (key === "") return { refused: "A conversation is named conversation/<conversation_id>." };
    return { kind: "conversation", conversation_id: key };
  }
  return {
    refused: `'${word}' names no text. A text is manual, person, notebook/<page title>, conversation/<conversation_id> or a URL.`,
  };
}

function parse_scope_address(word: string): Scope_address | { refused: string } {
  if (word === "conversations") return { kind: "conversations" };
  if (word === "notebook") return { kind: "notebook_all" };
  return parse_text_address(word);
}

function text_name(address: Text_address): string {
  switch (address.kind) {
    case "manual":
      return "manual";
    case "person":
      return "person";
    case "notebook":
      return `notebook/${address.page_title}`;
    case "conversation":
      return `conversation/${address.conversation_id}`;
    case "web":
      return address.url;
  }
}

interface Named_text {
  name: string;
  text: string;
}

type Text_lookup = { kind: "text"; text: string } | { kind: "refused"; text: string };

interface Calm_text_reader {
  read_text(address: Text_address, conversation_so_far: readonly Message_param[]): Promise<Text_lookup>;
  read_scope(address: Scope_address, conversation_so_far: readonly Message_param[]): Promise<Named_text[] | { refused: string }>;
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
  // A web page is fetched once per turn, and a conversation is rendered once per turn.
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

  async function read_text(address: Text_address, conversation_so_far: readonly Message_param[]): Promise<Text_lookup> {
    switch (address.kind) {
      case "manual":
        return { kind: "text", text: evaluate_read_otis_manual().text };
      case "person":
        return { kind: "text", text: await write_set.read_person_information() };
      case "notebook": {
        const pages = await write_set.read_notebook_pages();
        if (!Object.hasOwn(pages, address.page_title)) {
          return { kind: "refused", text: `There is no notebook page titled '${address.page_title}'.` };
        }
        return { kind: "text", text: pages[address.page_title]! };
      }
      case "conversation":
        return read_conversation(address.conversation_id);
      case "web":
        return read_web_page(address.url, conversation_so_far);
    }
  }

  async function read_scope(
    address: Scope_address,
    conversation_so_far: readonly Message_param[],
  ): Promise<Named_text[] | { refused: string }> {
    if (address.kind === "conversations") {
      const snapshot = await write_set.read_history_snapshot(active_conversation_id);
      return previous_conversations_of(snapshot).map((conversation) => ({
        name: `conversation/${conversation.conversation_id}`,
        text: conversation_text(snapshot, conversation),
      }));
    }
    if (address.kind === "notebook_all") {
      const pages = await write_set.read_notebook_pages();
      return Object.entries(pages).map(([title, text]) => ({ name: `notebook/${title}`, text }));
    }
    const lookup = await read_text(address, conversation_so_far);
    if (lookup.kind === "refused") return { refused: lookup.text };
    return [{ name: text_name(address), text: lookup.text }];
  }

  return { read_text, read_scope };
}

function refused(text: string): Text_tool_result {
  return { text, is_error: true };
}

function scoped_chapter(index: Calm_text_index, titles: string[]): Calm_chapter | null | Text_tool_result {
  if (titles.length === 0) return null;
  const lookup = find_calm_chapter(index, titles);
  return lookup.kind === "found" ? lookup.chapter : refused(lookup.text);
}

function is_tool_result(value: unknown): value is Text_tool_result {
  return typeof value === "object" && value !== null && "is_error" in value;
}

async function write_text_back(address: Text_address, text: string, write_set: Turn_write_set): Promise<Text_tool_result | null> {
  switch (address.kind) {
    case "notebook":
      await write_set.apply_notebook_effect({ kind: "write", page_title: address.page_title, content: text });
      return null;
    case "person":
      await write_set.write_person_information(text);
      return null;
    case "manual":
      return refused("The manual is read only.");
    case "conversation":
      return refused("A previous conversation is read only.");
    case "web":
      return refused("A web page is read only.");
  }
}

function line_of(tool_use: Tool_use_block, tool_name: string): string {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const value = input[tool_name];
  return typeof value === "string" ? value : "";
}

export async function evaluate_calm_md(
  line: string,
  reader: Calm_text_reader,
  write_set: Turn_write_set,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  const { words, rest } = parse_calm_line(line);
  const [verb, text_word, ...arguments_after_text] = words;
  if (verb === undefined || !(calm_md_verbs as readonly string[]).includes(verb)) {
    return refused(`The line starts with a verb: ${calm_md_verbs.join(", ")}.`);
  }
  if (text_word === undefined) return refused("The verb is followed by the text it works on.");
  const address = parse_text_address(text_word);
  if ("refused" in address) return refused(address.refused);
  const lookup = await reader.read_text(address, conversation_so_far);
  if (lookup.kind === "refused") return refused(lookup.text);
  const index = index_calm_text(lookup.text);

  switch (verb) {
    case "toc": {
      const scope = scoped_chapter(index, arguments_after_text);
      if (is_tool_result(scope)) return scope;
      return { text: calm_toc(index, scope), is_error: false };
    }
    case "read": {
      const found = find_calm_chapter(index, arguments_after_text);
      if (found.kind === "refused") return refused(found.text);
      return { text: calm_read(index, found.chapter), is_error: false };
    }
    case "find": {
      const [word, ...titles] = arguments_after_text;
      if (word === undefined) return refused("find takes the word to find after the text.");
      const scope = scoped_chapter(index, titles);
      if (is_tool_result(scope)) return scope;
      return { text: calm_find(index, word, scope), is_error: false };
    }
    case "write": {
      const found = find_calm_chapter(index, arguments_after_text);
      if (found.kind === "refused") return refused(found.text);
      if (rest.trim() === "") return refused("write takes the chapter after a line break, heading line first.");
      const change = calm_write(index, found.chapter, rest);
      if (change.kind === "refused") return refused(change.text);
      const not_writable = await write_text_back(address, change.text, write_set);
      return not_writable ?? { text: change.result, is_error: false };
    }
    case "replace": {
      if (arguments_after_text.length < 3) {
        return refused("replace takes the title path, then old_text, then new_text; an empty new_text is \"\".");
      }
      const new_text = arguments_after_text[arguments_after_text.length - 1]!;
      const old_text = arguments_after_text[arguments_after_text.length - 2]!;
      const titles = arguments_after_text.slice(0, -2);
      const found = find_calm_chapter(index, titles);
      if (found.kind === "refused") return refused(found.text);
      const change = calm_replace(index, found.chapter, old_text, new_text);
      if (change.kind === "refused") return refused(change.text);
      const not_writable = await write_text_back(address, change.text, write_set);
      return not_writable ?? { text: change.result, is_error: false };
    }
    default:
      return refused(`The line starts with a verb: ${calm_md_verbs.join(", ")}.`);
  }
}

export async function evaluate_calm_grep(
  line: string,
  reader: Calm_text_reader,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  const { words } = parse_calm_line(line);
  const [zoom, pattern_word, scope_word] = words;
  if (zoom === undefined || !(calm_grep_zooms as readonly string[]).includes(zoom)) {
    return refused(`The line starts with a zoom: ${calm_grep_zooms.join(", ")}.`);
  }
  if (pattern_word === undefined) return refused("The zoom is followed by the pattern.");
  if (scope_word === undefined) return refused("The pattern is followed by the text or the scope.");
  const pattern = compile_calm_pattern(pattern_word, false);
  if ("error" in pattern) return refused(pattern.error);
  const address = parse_scope_address(scope_word);
  if ("refused" in address) return refused(address.refused);
  const texts = await reader.read_scope(address, conversation_so_far);
  if ("refused" in texts) return refused(texts.refused);

  const hits = texts
    .map((named) => ({ named, lines: grep_matching_lines(index_calm_text(named.text).lines, pattern) }))
    .filter((hit) => hit.lines.length > 0);

  switch (zoom) {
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
      if (texts.length !== 1) return refused("what reads one text; name it, not a scope.");
      const shown = grep_what(index_calm_text(texts[0]!.text).lines, pattern);
      return { text: shown.length === 0 ? "nowhere" : shown.join("\n"), is_error: false };
    }
    default:
      return refused(`The line starts with a zoom: ${calm_grep_zooms.join(", ")}.`);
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
      tool_use.name === calm_grep_tool_name
        ? evaluate_calm_grep(line_of(tool_use, calm_grep_tool_name), reader, conversation_so_far)
        : evaluate_calm_md(line_of(tool_use, calm_md_tool_name), reader, write_set, conversation_so_far),
  };
}
