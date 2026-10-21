import {
  run_otis_tool_turn,
  type Otis_reply_outcome,
  type Request_observer,
  type Response_observer,
} from "../anthropic/anthropic_client_seam";
import type {
  Online_model_id,
  Otis_reasoning_effort,
  Otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param } from "../anthropic/anthropic_types";
import type { Usage_context } from "../anthropic/record_model_usage";
import { read_cache_enabled, read_cache_TTL } from "../storage/technical_config_storage";
import { log_flow_streaming_witness } from "./flow_streaming_tools";
import { assemble_otis_prompt, type Otis_prose_layers } from "./otis_prompt_assembler";
import { remember_conversation_request } from "./cache_keep_alive";
import { place_recall_message } from "./recall_message";
import { compose_tool_bundles, type Tool_bundle } from "./tool_composition";

export interface Run_otis_turn_options {
  api_key: string;
  prose_layers: Otis_prose_layers;
  language_hint: string | null;
  // Kept separate so place_recall_message alone positions the recall message in the conversation; callers just hand over the raw pieces.
  conversation_opening: Message_param[];
  // The recall message to append after the replayed turns, or null when the stored transcript already carries the current one — decided by the caller through recall_message_to_append, since the caller also stores it.
  recall_message: Message_param | null;
  replayed_turns: Message_param[];
  // Kept separate so the caller can pass the same value straight through to the stored transcript.
  new_user_message: Message_param;
  tool_bundles: Tool_bundle[];
  model: Online_model_id;
  max_tokens: number;
  reasoning_effort: Otis_reasoning_effort;
  thinking_type: Otis_thinking_type;
  usage_context?: Usage_context;
  // Called with each response of the tool loop, beside the flow-streaming witness: a caller's own console line, such as the cache check.
  observe_response?: Response_observer;
}

// Tests substitute a stub here, keeping the request- and tool-composition above it unit-testable without a real network call.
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
      ...place_recall_message(options.conversation_opening, options.replayed_turns, options.recall_message),
      options.new_user_message,
    ],
    model: options.model,
    max_tokens: options.max_tokens,
    reasoning_effort: options.reasoning_effort,
    thinking_type: options.thinking_type,
    // Read fresh per turn rather than threaded through options — cache config has no other caller-visible effect, unlike reasoning_effort/thinking_type.
    cache_enabled: read_cache_enabled(),
    cache_TTL: read_cache_TTL(),
    tools,
  });

  // Each round's request, as it goes out, is remembered for the conversation's keep-alive, which re-sends the last of them byte for byte.
  const conversation_id = options.usage_context?.conversation_id;
  const cache_TTL = read_cache_enabled() ? read_cache_TTL() : undefined;
  const observe_request: Request_observer = (round_request) => {
    if (conversation_id) remember_conversation_request(conversation_id, round_request, cache_TTL);
  };

  // Every round's response passes the flow-streaming witness, which writes its console line only for a round that holds a flow_mantra call, and the caller's observer, if any.
  const observe_response: Response_observer = (message) => {
    options.observe_response?.(message);
    log_flow_streaming_witness(message);
  };
  return run_tool_turn(options.api_key, request, dispatch, options.usage_context, observe_response, observe_request);
}
