import type { Tool_dispatch } from "../anthropic/anthropic_client_seam";
import type { Named_tool_union } from "../anthropic/anthropic_types";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { log_tool_call } from "../diagnostics/file_log";
import { notebook_tool_bundle } from "./notebook_tools";
import type { Otis_tool_storage } from "./otis_tool_storage";
import { person_information_tool_bundle } from "./person_information_tool";

const tool_log = create_logger("tools");

// A bundle with no dispatch carries dispatch-less native tools (e.g. web_search) — server-executed, so a call to one never arrives as a tool_use block for us to route.
export interface Tool_bundle {
  tools: Named_tool_union[];
  dispatch?: Tool_dispatch;
}

export interface Composed_tools {
  tools: Named_tool_union[];
  dispatch: Tool_dispatch;
}

// The always-on pair every Otis turn (conversation or meet-Otis) composes alongside its intent-specific bundles.
export function otis_tool_bundles(tool_storage: Otis_tool_storage): Tool_bundle[] {
  return [notebook_tool_bundle(tool_storage), person_information_tool_bundle(tool_storage)];
}

export function compose_tool_bundles(bundles: Tool_bundle[]): Composed_tools {
  const dispatch_by_tool_name = new Map<string, Tool_dispatch>();
  const seen_tool_names = new Set<string>();
  const tools: Named_tool_union[] = [];
  for (const bundle of bundles) {
    for (const tool of bundle.tools) {
      if (seen_tool_names.has(tool.name)) {
        throw new Error(`Two tool bundles both define a tool named '${tool.name}'.`);
      }
      seen_tool_names.add(tool.name);
      if (bundle.dispatch) dispatch_by_tool_name.set(tool.name, bundle.dispatch);
      tools.push(tool);
    }
  }
  const dispatch: Tool_dispatch = async (tool_use, conversation_so_far) => {
    const handler = dispatch_by_tool_name.get(tool_use.name);
    if (!handler) {
      tool_log.warn(`unknown tool '${tool_use.name}'`);
      return { text: `Unknown tool '${tool_use.name}'.`, is_error: true };
    }
    const result = await handler(tool_use, conversation_so_far);
    log_tool_call({ tool_name: tool_use.name, input: tool_use.input, result });
    if ("entry" in result) {
      tool_log.log(
        `${tool_use.name}(${preview_for_log(tool_use.input, 80)}) — ${result.entry.outcome}`,
      );
    } else {
      tool_log.log(
        `${tool_use.name}(${preview_for_log(tool_use.input, 80)}) — ${
          result.is_error ? "error" : "ok"
        }: ${preview_for_log(result.text, 120)}`,
      );
    }
    return result;
  };
  return { tools, dispatch };
}
