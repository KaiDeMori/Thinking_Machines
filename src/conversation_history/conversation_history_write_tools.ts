import type { Tool_call_entry, Tool_dispatch, Tool_entry_result } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block } from "../anthropic/anthropic_types";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { wrap_shown_in_chat } from "../otis/shown_in_chat";
import type { Tool_bundle } from "../otis/tool_composition";
import type { Tool_entry_renderer } from "../otis/tool_entry_registry";
import {
  create_category,
  find_category_by_name,
  normalise_category_name,
  rename_category,
  type Stored_conversation_category,
} from "../storage/conversation_category_store";
import { move_conversations, sort_conversation } from "../storage/conversation_store";
import {
  previous_conversations_of,
  read_conversation_history_snapshot,
  type Conversation_history_snapshot,
} from "./conversation_history_snapshot";

export const conversation_history_sort_tool_name = "conversation_history_sort";
export const conversation_history_move_tool_name = "conversation_history_move";
export const conversation_history_rename_category_tool_name = "conversation_history_rename_category";

// Composed only on the history intent's turn, whose prose carries the discipline: propose, confirm, then act.
export const conversation_history_write_tools: Tool[] = [
  {
    name: conversation_history_sort_tool_name,
    description:
      "File one previous conversation by its conversation_id: give it a title, a summary, and a category. " +
      "category_name names an existing category as the overview spells it, or a new one to create. Only once the " +
      "person has agreed to the title, the summary, and the category — the shelf is theirs. The change shows in " +
      "the chat as it lands.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        conversation_id: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
        category_name: { type: "string" },
      },
      required: ["conversation_id", "title", "summary", "category_name"],
    },
  },
  {
    name: conversation_history_move_tool_name,
    description:
      "Move one or more previous conversations into a category, by their conversation_ids, keeping their titles " +
      "and summaries — a list, so merging one category into another is a single call. category_name names an " +
      "existing category or a new one to create; a category left empty disappears. Only once the person has agreed.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        conversation_ids: { type: "array", items: { type: "string" } },
        category_name: { type: "string" },
      },
      required: ["conversation_ids", "category_name"],
    },
  },
  {
    name: conversation_history_rename_category_tool_name,
    description:
      "Rename a category: category_name as the overview spells it, new_name as it should read. Only once the " +
      "person has agreed.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category_name: { type: "string" },
        new_name: { type: "string" },
      },
      required: ["category_name", "new_name"],
    },
  },
];

export type Category_target =
  | { kind: "existing"; category_id: string; name: string }
  | { kind: "new"; name: string };

export type Conversation_history_write_effect =
  | { kind: "none" }
  | { kind: "sort"; conversation_id: string; title: string; summary: string; category: Category_target }
  | { kind: "move"; conversation_ids: string[]; category: Category_target }
  | { kind: "rename_category"; category_id: string; new_name: string };

export interface Conversation_history_write_evaluation {
  result: Tool_entry_result;
  effect: Conversation_history_write_effect;
}

const no_effect: Conversation_history_write_effect = { kind: "none" };
const overview_hint = "The overview lists every previous conversation with its id.";

export function evaluate_conversation_history_write_tool(
  snapshot: Conversation_history_snapshot,
  tool_use: Tool_use_block,
): Conversation_history_write_evaluation {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  switch (tool_use.name) {
    case conversation_history_sort_tool_name:
      return evaluate_sort(snapshot, input);
    case conversation_history_move_tool_name:
      return evaluate_move(snapshot, input);
    case conversation_history_rename_category_tool_name:
      return evaluate_rename_category(snapshot, input);
    default:
      return failure("unknown_tool", `Unknown tool '${tool_use.name}'.`);
  }
}

// Every outcome resolves to an entry rendered once through the shared renderer, so the wire text to Otis and the statement shown to the person come from one record.
export function create_conversation_history_write_dispatch(
  user_id: string,
  active_conversation_id: string,
  apply: typeof apply_conversation_history_write_effect = apply_conversation_history_write_effect,
): Tool_dispatch {
  return async (tool_use) => {
    const snapshot = await read_conversation_history_snapshot(user_id, active_conversation_id);
    const { result, effect } = evaluate_conversation_history_write_tool(snapshot, tool_use);
    if (effect.kind !== "none") await apply(user_id, effect);
    const entry: Tool_call_entry = {
      tool_name: tool_use.name,
      tool_use_id: tool_use.id,
      call_input: tool_use.input,
      result,
    };
    return {
      entry: result,
      text: conversation_history_write_entry_renderer.to_otis(entry),
      is_error: result.outcome === "error",
    };
  };
}

export function conversation_history_write_tool_bundle(user_id: string, active_conversation_id: string): Tool_bundle {
  return {
    tools: conversation_history_write_tools,
    dispatch: create_conversation_history_write_dispatch(user_id, active_conversation_id),
  };
}

export async function apply_conversation_history_write_effect(
  user_id: string,
  effect: Conversation_history_write_effect,
): Promise<void> {
  switch (effect.kind) {
    case "sort": {
      const category_id = await resolve_category_id(user_id, effect.category);
      await sort_conversation(effect.conversation_id, {
        title: effect.title,
        summary: effect.summary,
        category_id,
      });
      return;
    }
    case "move": {
      const category_id = await resolve_category_id(user_id, effect.category);
      await move_conversations(effect.conversation_ids, category_id);
      return;
    }
    case "rename_category":
      await rename_category(effect.category_id, effect.new_name);
      return;
    case "none":
      return;
  }
}

async function resolve_category_id(user_id: string, target: Category_target): Promise<string> {
  if (target.kind === "existing") return target.category_id;
  return (await create_category(user_id, target.name)).category_id;
}

// The statement the person sees, rendered from the stored record, and the same sentence wrapped for Otis so it is never restated.
export const conversation_history_write_entry_renderer: Tool_entry_renderer = {
  to_otis: (entry) => {
    if (entry.result.outcome !== "ok") return entry.result.detail ?? "The change could not be made.";
    const statement = render_write_statement(entry.tool_name, entry.result.record);
    return statement ? wrap_shown_in_chat(statement) : "Done.";
  },
  to_user: (stored) =>
    stored.result.outcome === "ok" ? render_write_statement(stored.tool_name, stored.result.record) : null,
};

export function render_write_statement(tool_name: string, record: Record<string, unknown>): string | null {
  const text = current_UI_strings().conversation_history;
  switch (tool_name) {
    case conversation_history_sort_tool_name: {
      if (typeof record.title !== "string" || typeof record.category_name !== "string") return null;
      return record.category_created
        ? text.sorted_into_new_category(record.title, record.category_name)
        : text.sorted_into(record.title, record.category_name);
    }
    case conversation_history_move_tool_name: {
      if (typeof record.conversation_count !== "number" || typeof record.category_name !== "string") return null;
      return record.category_created
        ? text.moved_into_new_category(record.conversation_count, record.category_name)
        : text.moved_into(record.conversation_count, record.category_name);
    }
    case conversation_history_rename_category_tool_name: {
      if (typeof record.previous_name !== "string" || typeof record.new_name !== "string") return null;
      return text.renamed_category(record.previous_name, record.new_name);
    }
    default:
      return null;
  }
}

function evaluate_sort(
  snapshot: Conversation_history_snapshot,
  input: Record<string, unknown>,
): Conversation_history_write_evaluation {
  const conversation_id = read_string(input.conversation_id);
  const conversation_failure = check_previous_conversation(snapshot, conversation_id);
  if (conversation_failure) return conversation_failure;
  const title = read_string(input.title);
  if (!title) return failure("title_missing", "A title is required.");
  const category = resolve_category_target(snapshot.categories, read_string(input.category_name));
  if (!category) return missing_category_name();
  return {
    result: {
      outcome: "ok",
      record: { title, category_name: category.name, category_created: category.kind === "new" },
    },
    effect: {
      kind: "sort",
      conversation_id,
      title,
      summary: read_string(input.summary),
      category,
    },
  };
}

function evaluate_move(
  snapshot: Conversation_history_snapshot,
  input: Record<string, unknown>,
): Conversation_history_write_evaluation {
  const conversation_ids = Array.isArray(input.conversation_ids)
    ? input.conversation_ids.filter((id): id is string => typeof id === "string").map((id) => id.trim()).filter(Boolean)
    : [];
  if (conversation_ids.length === 0) {
    return failure("conversation_ids_missing", `conversation_ids must list at least one previous conversation's id. ${overview_hint}`);
  }
  const previous_ids = new Set(previous_conversations_of(snapshot).map((conversation) => conversation.conversation_id));
  const unknown_ids = conversation_ids.filter((id) => !previous_ids.has(id));
  if (unknown_ids.length > 0) {
    return failure(
      "conversations_unknown",
      `These ids name no previous conversation: ${unknown_ids.map((id) => `'${id}'`).join(", ")}. ${overview_hint}`,
    );
  }
  const category = resolve_category_target(snapshot.categories, read_string(input.category_name));
  if (!category) return missing_category_name();
  const distinct_ids = [...new Set(conversation_ids)];
  return {
    result: {
      outcome: "ok",
      record: {
        conversation_count: distinct_ids.length,
        category_name: category.name,
        category_created: category.kind === "new",
      },
    },
    effect: { kind: "move", conversation_ids: distinct_ids, category },
  };
}

function evaluate_rename_category(
  snapshot: Conversation_history_snapshot,
  input: Record<string, unknown>,
): Conversation_history_write_evaluation {
  const category_name = read_string(input.category_name);
  if (!category_name) return failure("category_name_missing", "A category_name is required.");
  const category = find_category_by_name(snapshot.categories, category_name);
  if (!category) {
    const listing =
      snapshot.categories.length === 0
        ? "There are no categories yet."
        : `The categories are: ${snapshot.categories.map((candidate) => candidate.name).join(", ")}.`;
    return failure("category_unknown", `No category named '${category_name}'. ${listing}`);
  }
  const new_name = normalise_category_name(read_string(input.new_name));
  if (!new_name) return failure("new_name_missing", "A new_name is required.");
  if (new_name === category.name) {
    return failure("name_unchanged", `The category is already named '${category.name}'.`);
  }
  const taken_by = find_category_by_name(snapshot.categories, new_name);
  if (taken_by && taken_by.category_id !== category.category_id) {
    return failure(
      "new_name_taken",
      `A category named '${taken_by.name}' already exists. To merge, move the conversations into it instead.`,
    );
  }
  return {
    result: { outcome: "ok", record: { previous_name: category.name, new_name } },
    effect: { kind: "rename_category", category_id: category.category_id, new_name },
  };
}

function check_previous_conversation(
  snapshot: Conversation_history_snapshot,
  conversation_id: string,
): Conversation_history_write_evaluation | null {
  if (!conversation_id) return failure("conversation_id_missing", `A conversation_id is required. ${overview_hint}`);
  if (conversation_id === snapshot.active_conversation_id) {
    return failure(
      "conversation_active",
      "That id is this very conversation, which is not on the shelf yet. Only previous conversations can be sorted.",
    );
  }
  const exists = previous_conversations_of(snapshot).some((conversation) => conversation.conversation_id === conversation_id);
  if (!exists) {
    return failure("conversation_unknown", `No previous conversation with the id '${conversation_id}'. ${overview_hint}`);
  }
  return null;
}

// The one matching rule decides between an existing category and a new one; a blank name is neither.
function resolve_category_target(
  categories: readonly Stored_conversation_category[],
  category_name: string,
): Category_target | null {
  const name = normalise_category_name(category_name);
  if (!name) return null;
  const existing = find_category_by_name(categories, name);
  return existing ? { kind: "existing", category_id: existing.category_id, name: existing.name } : { kind: "new", name };
}

function missing_category_name(): Conversation_history_write_evaluation {
  return failure(
    "category_name_missing",
    "A category_name is required — an existing category as the overview spells it, or a new name.",
  );
}

function failure(status: string, detail: string): Conversation_history_write_evaluation {
  return { result: { outcome: "error", status, detail }, effect: no_effect };
}

function read_string(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
