import type { Tool_call_entry } from "../anthropic/anthropic_client_seam";
import {
  conversation_history_move_tool_name,
  conversation_history_rename_category_tool_name,
  conversation_history_taxonomize_tool_name,
  conversation_history_write_entry_renderer,
} from "../conversation_history/conversation_history_write_tools";
import type { Stored_tool_result } from "../storage/tool_result_store";
import {
  ruse_generator_entry_renderer,
  ruse_generator_tool_name,
} from "./ruse_generator_tool";

export interface Tool_entry_renderer {
  // Transient — computed once by the dispatch that owns it, at call time, never persisted or re-rendered. Takes the live entry shape, call_input included.
  to_otis: (entry: Tool_call_entry) => string;
  // Re-derived every time a turn is displayed, from the stored side-table record.
  to_person: (stored: Stored_tool_result) => string | null;
}

export type Tool_entry_registry = Record<string, Tool_entry_renderer>;

export const tool_entry_registry: Tool_entry_registry = {
  [ruse_generator_tool_name]: ruse_generator_entry_renderer,
  [conversation_history_taxonomize_tool_name]: conversation_history_write_entry_renderer,
  [conversation_history_move_tool_name]: conversation_history_write_entry_renderer,
  [conversation_history_rename_category_tool_name]: conversation_history_write_entry_renderer,
};

export function render_entries_to_person(
  entries: Stored_tool_result[],
  registry: Tool_entry_registry = tool_entry_registry,
): string[] {
  return entries
    .map((entry) => registry[entry.tool_name]?.to_person(entry) ?? null)
    .filter((block): block is string => block !== null);
}
