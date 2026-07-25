import { run_otis_tool_turn, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import type {
  Online_model_id,
  Otis_reasoning_effort,
  Otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param } from "../anthropic/anthropic_types";
import { assemble_otis_prompt, type Otis_prose_layers } from "./otis_prompt_assembler";
import { compose_tool_bundles, type Tool_bundle } from "./tool_composition";

export interface Run_otis_turn_options {
  api_key: string;
  prose_layers: Otis_prose_layers;
  language_hint: string | null;
  // The three slots that make up the replayed history stay separate arguments — rather than one
  // pre-merged array — so the standing note's position (after the opening, before the replayed
  // turns) is structural, not index arithmetic the caller has to get right
  // (planning/Conversation_History_course_correction.md, C5). The new user message stays its own
  // argument too, so the caller can reuse the same value for the stored transcript, with no slicing
  // back apart (planning/Conversation_History_and_Caching_implementation_plan.md, Step 4).
  conversation_opening: Message_param[];
  standing_note: Message_param | null;
  replayed_turns: Message_param[];
  new_user_message: Message_param;
  tool_bundles: Tool_bundle[];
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
  const { tools, dispatch } = compose_tool_bundles(options.tool_bundles);

  const request = assemble_otis_prompt({
    prose_layers: options.prose_layers,
    language_hint: options.language_hint,
    conversation: [
      ...options.conversation_opening,
      ...(options.standing_note ? [options.standing_note] : []),
      ...options.replayed_turns,
      options.new_user_message,
    ],
    model: options.model,
    max_tokens: options.max_tokens,
    reasoning_effort: options.reasoning_effort,
    thinking_type: options.thinking_type,
    tools,
  });

  return run_tool_turn(options.api_key, request, dispatch);
}
