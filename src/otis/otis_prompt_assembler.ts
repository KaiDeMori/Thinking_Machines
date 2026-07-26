import type { Otis_reasoning_effort, Otis_thinking_type } from "../anthropic/anthropic_models";
import type { Message_create_params, Message_param, Tool_union } from "../anthropic/anthropic_types";
import { otis_chat_legend_layer } from "./otis_prose_layers";

export interface Otis_prose_layers {
  character: string;
  intent: string;
  notebook_stance: string;
}

export interface Otis_prompt_input {
  prose_layers: Otis_prose_layers;
  language_hint: string | null;
  conversation: Message_param[];
  model: string;
  max_tokens: number;
  reasoning_effort: Otis_reasoning_effort;
  thinking_type: Otis_thinking_type;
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
    chat_legend,
    prose_layers.intent,
    prose_layers.notebook_stance,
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
  const request: Message_create_params = {
    model: input.model,
    max_tokens: input.max_tokens,
    thinking: { type: input.thinking_type },
    output_config: { effort: input.reasoning_effort },
    // A one-element array, not a plain string, so the block can carry its own cache_control — the stable-prefix marker a request falls back to when the travelling one below misses.
    system: [
      {
        type: "text",
        text: assemble_otis_system_prompt(input.prose_layers, input.language_hint),
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ],
    messages: input.conversation,
    // 1h, not the 5m default: the breakpoint must outlive the model's own generation time plus the gap until the next human reply.
    cache_control: { type: "ephemeral", ttl: "1h" },
    // trigger, keep, clear_at_least, clear_tool_inputs and exclude_tools all omitted, so the documented server defaults apply.
    // Sent unconditionally — no runtime capability gate. compact_20260112 is rejected by the live context-management-2025-06-27
    // beta gate (only clear_thinking_20251015 / clear_tool_uses_20250919 are accepted), so this uses the older edit type.
    context_management: { edits: [{ type: "clear_tool_uses_20250919" }] },
    // The SDK only attaches the anthropic-beta header when betas is populated — context_management is rejected as an unrecognized field without it.
    betas: ["context-management-2025-06-27"],
  };
  if (input.tools.length > 0) {
    request.tools = input.tools;
  }
  return request;
}
