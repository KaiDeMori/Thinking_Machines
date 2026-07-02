import type Anthropic from "@anthropic-ai/sdk";

import { notebook_reserved_page_title } from "../storage/notebook_store";

// Assembles Otis at send time from her layers. Everything here is pure: the system prompt is composed
// from plain strings + structured user context, and the final Messages request is built around it.
// The actual SDK call lives at the edge (src/anthropic/); reading the otis/*.md files lives in
// otis_prose_layers.ts. Keeping this pure makes composition unit-testable and lets alternate persona
// drafts flow through the same composer, so the prose can be refined freely.

// The authored prose layers, already loaded as strings. Composed in the order they appear
// here: global character first, then the one chosen intent, then the always-on notebook stance
// that introduces the user-context section, then any transient activity.
export interface Otis_prose_layers {
  character: string;
  intent: string;
  notebook_stance: string;
  active_activity: string | null;
}

// The dynamic per-user context rendered into Otis's system prompt. Each field renders only when
// present, so a fresh user gets just character + intent.
export interface Otis_user_context {
  reserved_page: string | null;
  notebook_page_titles: string[] | null;
  language_hint: string | null;
}

export interface Otis_prompt_input {
  prose_layers: Otis_prose_layers;
  user_context: Otis_user_context;
  conversation: Anthropic.MessageParam[];
  model: string;
  max_tokens: number;
  tools: NonNullable<Anthropic.MessageCreateParams["tools"]>;
}

export function assemble_otis_system_prompt(
  prose_layers: Otis_prose_layers,
  user_context: Otis_user_context,
): string {
  const sections = [
    prose_layers.character,
    prose_layers.intent,
    prose_layers.notebook_stance,
    render_user_context_section(user_context),
    prose_layers.active_activity,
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
    system: assemble_otis_system_prompt(input.prose_layers, input.user_context),
    messages: input.conversation,
  };
  if (input.tools.length > 0) {
    request.tools = input.tools;
  }
  return request;
}

// Renders the structured user context into prose. Fields not yet known are omitted, with one
// exception: the always-present reserved page, whose heading renders whenever the page exists
// (reserved_page is a string, even ""), so the notebook stance's "already here above, under that
// same heading" stays literally true and Otis is always handed the exact title to write to.
// Returns null when nothing at all is known, so the composer drops the section entirely.
function render_user_context_section(user_context: Otis_user_context): string | null {
  const lines: string[] = [];

  // The heading is derived from the one title constant — a single source of truth shared with the
  // store key and the notebook_* tool target, never a second hard-coded copy.
  if (user_context.reserved_page !== null) {
    const body = user_context.reserved_page.trim() || "(empty — nothing written here yet)";
    lines.push(`# ${notebook_reserved_page_title}`, body);
  }
  if (user_context.notebook_page_titles && user_context.notebook_page_titles.length > 0) {
    lines.push(
      "# Other notebook pages you have opened",
      user_context.notebook_page_titles.map((title) => `- ${title}`).join("\n"),
    );
  }
  if (user_context.language_hint?.trim()) {
    lines.push(
      `Preferred reply language (a soft hint, mixed-mode welcome): ${user_context.language_hint.trim()}`,
    );
  }

  return lines.length > 0 ? lines.join("\n\n") : null;
}
