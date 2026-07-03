import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch, Tool_result_payload } from "../anthropic/anthropic_client_seam";
import type { Tool_bundle } from "./tool_composition";
import {
  person_information_heading,
  write_person_information,
} from "../storage/person_information_store";

export const person_information_write_tool_name = "person_information_write";

export const person_information_tool: Anthropic.Tool = {
  name: person_information_write_tool_name,
  description:
    `Replace your whole read of the person with full_content — your honest, lightly-held sense of ` +
    `who you are thinking with. It always rides with you under '${person_information_heading}', so you ` +
    `never look it up; this tool is only how you revise it. A write is the whole thing, never an append ` +
    `— keep what is still true, fold in what is new, and keep it short.`,
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { full_content: { type: "string" } },
    required: ["full_content"],
  },
};

export type Person_information_effect = { kind: "none" } | { kind: "write"; content: string };

export interface Person_information_tool_evaluation {
  result: Tool_result_payload;
  effect: Person_information_effect;
}

export function evaluate_person_information_tool(
  tool_use: Anthropic.ToolUseBlock,
): Person_information_tool_evaluation {
  if (tool_use.name !== person_information_write_tool_name) {
    return {
      result: { text: `Unknown tool '${tool_use.name}'.`, is_error: true },
      effect: { kind: "none" },
    };
  }
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  if (typeof input.full_content !== "string") {
    return {
      result: {
        text: "A full_content is required — your whole read of the person, in your own words.",
        is_error: true,
      },
      effect: { kind: "none" },
    };
  }
  return {
    result: { text: `Updated your read of '${person_information_heading}'.`, is_error: false },
    effect: { kind: "write", content: input.full_content },
  };
}

export function create_person_information_dispatch(user_id: string): Tool_dispatch {
  return async (tool_use) => {
    const { result, effect } = evaluate_person_information_tool(tool_use);
    if (effect.kind === "write") {
      await write_person_information(user_id, effect.content);
    }
    return result;
  };
}

export function person_information_tool_bundle(user_id: string): Tool_bundle {
  return {
    tools: [person_information_tool],
    dispatch: create_person_information_dispatch(user_id),
  };
}
