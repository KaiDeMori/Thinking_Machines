import type { Stored_tool_entry } from "../storage/topic_store";
import {
  ruse_generator_entry_renderer,
  ruse_generator_tool_name,
} from "./ruse_generator_tool";

export interface Tool_entry_renderer {
  to_otis: (entry: Stored_tool_entry) => string;
  to_user: (entry: Stored_tool_entry) => string | null;
}

export type Tool_entry_registry = Record<string, Tool_entry_renderer>;

export const tool_entry_registry: Tool_entry_registry = {
  [ruse_generator_tool_name]: ruse_generator_entry_renderer,
};

export function render_entry_to_otis(
  entry: Stored_tool_entry,
  registry: Tool_entry_registry = tool_entry_registry,
): string {
  const renderer = registry[entry.tool_name];
  // Loud by choice: a stored entry whose tool has no renderer means the data has outlived the
  // code, and silently dropping it would falsify Otis's history. Once stored topics can legally
  // outlive the registry (backup/restore, export versioning), this needs a deliberate
  // tolerance-or-migration decision instead of a throw.
  if (!renderer) throw new Error(`No renderer registered for tool entry '${entry.tool_name}'.`);
  return renderer.to_otis(entry);
}

export function render_entries_to_user(
  entries: Stored_tool_entry[],
  registry: Tool_entry_registry = tool_entry_registry,
): string[] {
  return entries
    .map((entry) => registry[entry.tool_name]?.to_user(entry) ?? null)
    .filter((block): block is string => block !== null);
}
