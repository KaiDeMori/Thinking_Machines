import type Anthropic from "@anthropic-ai/sdk";

import type { Otis_reasoning_effort, Otis_thinking_type } from "../anthropic/anthropic_models";
import { otis_chat_legend_layer } from "./otis_prose_layers";
import { escape_shown_in_chat_markers } from "./shown_in_chat";
import { person_information_heading } from "../storage/person_information_store";

export interface Otis_prose_layers {
  character: string;
  intent: string;
  notebook_stance: string;
}

export interface Otis_user_context {
  person_information: string | null;
  notebook_page_titles: string[] | null;
  language_hint: string | null;
}

export interface Otis_prompt_input {
  prose_layers: Otis_prose_layers;
  user_context: Otis_user_context;
  conversation: Anthropic.MessageParam[];
  model: string;
  max_tokens: number;
  reasoning_effort: Otis_reasoning_effort;
  thinking_type: Otis_thinking_type;
  tools: NonNullable<Anthropic.MessageCreateParams["tools"]>;
}

// chat_legend defaults to the real, always-on layer — every real caller goes through
// assemble_otis_prompt, which never overrides it, so both compositions carry it by construction.
// The parameter exists only so tests can substitute a short synthetic string for the real prose.
export function assemble_otis_system_prompt(
  prose_layers: Otis_prose_layers,
  user_context: Otis_user_context,
  chat_legend: string = otis_chat_legend_layer,
): string {
  const sections = [
    prose_layers.character,
    chat_legend,
    prose_layers.intent,
    prose_layers.notebook_stance,
    render_user_context_section(user_context),
  ];
  return sections
    .map((section) => section?.trim())
    .filter((section): section is string => Boolean(section))
    .join("\n\n");
}

export function assemble_otis_prompt(
  input: Otis_prompt_input,
): Anthropic.MessageCreateParamsNonStreaming {
  const request: Anthropic.MessageCreateParamsNonStreaming = {
    model: input.model,
    max_tokens: input.max_tokens,
    thinking: { type: input.thinking_type },
    output_config: { effort: input.reasoning_effort },
    system: assemble_otis_system_prompt(input.prose_layers, input.user_context),
    messages: input.conversation,
  };
  if (input.tools.length > 0) {
    request.tools = input.tools;
  }
  return request;
}

function render_user_context_section(user_context: Otis_user_context): string | null {
  const lines: string[] = [];

  // Renders whenever the record exists, even when the body is empty (person_information is "" not
  // null), so the heading is always present: notebook_stance.md refers to it as always here, and
  // that reference must stay literally true. person_information and the page titles are Otis-authored
  // (user-influenced), so their markers are escaped; the app-authored heading and framing are not.
  if (user_context.person_information !== null) {
    const body = user_context.person_information.trim() || "(empty — nothing written here yet)";
    lines.push(`# ${person_information_heading}`, escape_shown_in_chat_markers(body));
  }
  if (user_context.notebook_page_titles && user_context.notebook_page_titles.length > 0) {
    lines.push(
      "# Other notebook pages you have opened",
      user_context.notebook_page_titles
        .map((title) => `- ${escape_shown_in_chat_markers(title)}`)
        .join("\n"),
    );
  }
  if (user_context.language_hint?.trim()) {
    lines.push(
      `Preferred reply language (a soft hint, mixed-mode welcome): ${user_context.language_hint.trim()}`,
    );
  }

  return lines.length > 0 ? lines.join("\n\n") : null;
}
