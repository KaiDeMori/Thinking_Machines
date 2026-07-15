import type Anthropic from "@anthropic-ai/sdk";

import { run_otis_tool_turn, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import type {
  Online_model_id,
  Otis_reasoning_effort,
  Otis_thinking_type,
} from "../anthropic/anthropic_models";
import { assemble_otis_prompt, type Otis_prose_layers } from "./otis_prompt_assembler";
import { build_user_context_for_current_user } from "./otis_user_context";
import { notebook_tool_bundle } from "./notebook_tools";
import { person_information_tool_bundle } from "./person_information_tool";
import { compose_tool_bundles, type Tool_bundle } from "./tool_composition";

export interface Run_otis_turn_options {
  api_key: string;
  user_id: string;
  prose_layers: Otis_prose_layers;
  conversation: Anthropic.MessageParam[];
  extra_tool_bundles: Tool_bundle[];
  model: Online_model_id;
  max_tokens: number;
  reasoning_effort: Otis_reasoning_effort;
  thinking_type: Otis_thinking_type;
}

// The tool-turn runner is the one seam a test substitutes a stub for, in place of the real
// network call, so the request- and tool-composition above it stays unit-testable.
type Tool_turn_runner = typeof run_otis_tool_turn;

export async function run_otis_turn(
  options: Run_otis_turn_options,
  run_tool_turn: Tool_turn_runner = run_otis_tool_turn,
): Promise<Otis_reply_outcome> {
  const { tools, dispatch } = compose_tool_bundles([
    notebook_tool_bundle(options.user_id),
    person_information_tool_bundle(options.user_id),
    ...options.extra_tool_bundles,
  ]);

  const request = assemble_otis_prompt({
    prose_layers: options.prose_layers,
    user_context: await build_user_context_for_current_user(),
    conversation: options.conversation,
    model: options.model,
    max_tokens: options.max_tokens,
    reasoning_effort: options.reasoning_effort,
    thinking_type: options.thinking_type,
    tools,
  });

  return run_tool_turn(options.api_key, request, dispatch);
}
