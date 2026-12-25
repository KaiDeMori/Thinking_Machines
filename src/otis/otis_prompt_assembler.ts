import {
  otis_conversation_thinking_config,
  thinking_binding_controls_beta,
  type Otis_reasoning_effort,
  type Otis_thinking_type,
} from "../anthropic/anthropic_models";
import type {
  Cache_control,
  Message_create_params,
  Message_param,
  Text_block_param,
  Tool_union,
} from "../anthropic/anthropic_types";
import type { Cache_TTL } from "../storage/technical_config_storage";
import { otis_chat_legend_layer, otis_no_hurry_layer } from "./otis_prose_layers";

export interface Otis_prose_layers {
  character: string;
  intent: string;
  notebook_stance: string;
  // How the calm tools are used; carried by the turns that carry the tools.
  calm_tools?: string;
}

export interface Otis_prompt_input {
  prose_layers: Otis_prose_layers;
  language_hint: string | null;
  conversation: Message_param[];
  model: string;
  max_tokens: number;
  reasoning_effort: Otis_reasoning_effort;
  thinking_type: Otis_thinking_type;
  cache_enabled: boolean;
  cache_TTL: Cache_TTL;
  tools: Tool_union[];
}

// chat_legend defaults to the real, always-on layer — every real caller goes through assemble_otis_prompt, which never overrides it, so both compositions carry it by construction.
// The parameter exists only so tests can substitute a short synthetic string for the real prose.
export function assemble_otis_system_prompt(
  prose_layers: Otis_prose_layers,
  language_hint: string | null,
  chat_legend: string = otis_chat_legend_layer,
): string {
  const sections = [
    prose_layers.character,
    // Answers the text about speed that Anthropic's server puts in front of the system prompt. It has no heading of its own, so it stands before the first layer that has one.
    otis_no_hurry_layer,
    chat_legend,
    prose_layers.intent,
    prose_layers.notebook_stance,
    prose_layers.calm_tools,
  ];
  const prose = sections
    .map((section) => section?.trim())
    .filter((section): section is string => Boolean(section))
    .join("\n\n");

  const trimmed_hint = language_hint?.trim();
  if (!trimmed_hint) return prose;

  const language_hint_section =
    "<language_hint>\n\n" +
    `Preferred reply language (a soft hint, mixed-mode welcome): ${trimmed_hint}\n\n` +
    "</language_hint>";
  return `${prose}\n\n${language_hint_section}`;
}

export function assemble_otis_prompt(
  input: Otis_prompt_input,
): Message_create_params {
  // Configured via cache_enabled/cache_TTL (technical_config_storage.ts) rather than fixed, so a person can trade cache-write cost against hit-rate, or turn caching off entirely.
  const cache_control: Cache_control | null = input.cache_enabled
    ? { type: "ephemeral", ttl: input.cache_TTL }
    : null;

  // A one-element array, not a plain string, so the block can carry its own cache_control — the stable-prefix marker a request falls back to when the travelling one below misses.
  const system_block: Text_block_param = {
    type: "text",
    text: assemble_otis_system_prompt(input.prose_layers, input.language_hint),
  };
  if (cache_control) {
    system_block.cache_control = cache_control;
  }

  const request: Message_create_params = {
    model: input.model,
    max_tokens: input.max_tokens,
    thinking: otis_conversation_thinking_config(input.thinking_type),
    output_config: { effort: input.reasoning_effort },
    system: [system_block],
    messages: input.conversation,
    // Every request this assembler builds replays a transcript, so the binding beta and behaviour are unconditional on this path.
    betas: [thinking_binding_controls_beta],
  };
  // The travelling marker: the API places it on the last cacheable block of the request, so the next request reads the whole conversation from cache.
  if (cache_control) {
    request.cache_control = cache_control;
  }
  if (input.tools.length > 0) {
    request.tools = input.tools;
  }
  return request;
}
