import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch } from "../anthropic/anthropic_client_seam";

// How one capability offers itself to a turn: the tool schemas the model sees, paired with the
// dispatch that handles exactly those tools. A bundle owns its own tools and nothing else — the
// notebook bundle knows notebooks, the realm bundle knows realms, an onboarding-only bundle (like
// end-meeting) stays inside onboarding. Each turn site declares which bundles it wants, so the
// topic-conversation flow and onboarding compose their own tool sets independently and neither can
// break the other's.

export interface Tool_bundle {
  tools: Anthropic.Tool[];
  dispatch: Tool_dispatch;
}

export interface Composed_tools {
  tools: Anthropic.Tool[];
  dispatch: Tool_dispatch;
}

// Merges bundles into the one tools list and one routed dispatch a turn passes to the loop. Each
// incoming tool_use is routed to its owning bundle by name; a name no bundle claims returns a plain
// error rather than throwing mid-turn. Two bundles claiming the same tool name is a wiring bug, so
// it fails loudly at compose time instead of silently shadowing one handler with another.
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
      return { text: `Unknown tool '${tool_use.name}'.`, is_error: true };
    }
    return handler(tool_use);
  };
  return { tools, dispatch };
}
