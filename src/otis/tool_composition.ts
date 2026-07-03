import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch } from "../anthropic/anthropic_client_seam";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";

const tool_log = create_logger("tools");

export interface Tool_bundle {
  tools: Anthropic.Tool[];
  dispatch: Tool_dispatch;
}

export interface Composed_tools {
  tools: Anthropic.Tool[];
  dispatch: Tool_dispatch;
}

export function compose_tool_bundles(bundles: Tool_bundle[]): Composed_tools {
  const dispatch_by_tool_name = new Map<string, Tool_dispatch>();
  const tools: Anthropic.Tool[] = [];
  for (const bundle of bundles) {
    for (const tool of bundle.tools) {
      if (dispatch_by_tool_name.has(tool.name)) {
        throw new Error(`Two tool bundles both define a tool named '${tool.name}'.`);
      }
      dispatch_by_tool_name.set(tool.name, bundle.dispatch);
      tools.push(tool);
    }
  }
  const dispatch: Tool_dispatch = async (tool_use) => {
    const handler = dispatch_by_tool_name.get(tool_use.name);
    if (!handler) {
      tool_log.warn(`unknown tool '${tool_use.name}'`);
      return { text: `Unknown tool '${tool_use.name}'.`, is_error: true };
    }
    const result = await handler(tool_use);
    tool_log.log(tool_use.name, {
      input: tool_use.input,
      is_error: result.is_error,
      result: preview_for_log(result.text),
    });
    return result;
  };
  return { tools, dispatch };
}
