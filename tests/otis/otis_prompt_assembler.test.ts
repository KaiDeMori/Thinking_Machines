import { describe, it, expect } from "vitest";

import { auxiliary_model } from "@src/anthropic/anthropic_models";
import type { Message_param, Tool_union } from "@src/anthropic/anthropic_types";
import {
  assemble_otis_system_prompt,
  assemble_otis_prompt,
  type Otis_prose_layers,
  type Otis_user_context,
} from "@src/otis/otis_prompt_assembler";
import { otis_chat_legend_layer } from "@src/otis/otis_prose_layers";
import { person_information_heading } from "@src/storage/person_information_store";

const character_only_layers: Otis_prose_layers = {
  character: "CHARACTER",
  intent: "INTENT",
  notebook_stance: "",
};

const empty_user_context: Otis_user_context = {
  person_information: null,
  notebook_page_titles: null,
  language_hint: null,
};

describe("assemble_otis_system_prompt", () => {
  it("composes character then intent, in that order, with no legend override given", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      empty_user_context,
      "",
    );
    expect(system).toBe("CHARACTER\n\nINTENT");
  });

  it("composes character then the chat legend then intent, in that order", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      empty_user_context,
      "CHAT_LEGEND",
    );
    expect(system).toBe("CHARACTER\n\nCHAT_LEGEND\n\nINTENT");
  });

  it("carries the real chat legend layer by default, so a caller can never omit it", () => {
    const system = assemble_otis_system_prompt(character_only_layers, empty_user_context);
    expect(system).toContain(otis_chat_legend_layer.trim());
  });

  it("omits the user-context section entirely when nothing is known (the M1 case)", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      empty_user_context,
      "",
    );
    expect(system).not.toContain("Who I'm thinking with");
  });

  it("renders the user-context fields that are present, after the intent", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      {
        person_information: "Likes first principles.",
        notebook_page_titles: null,
        language_hint: "en-US",
      },
      "",
    );
    expect(system.indexOf("INTENT")).toBeLessThan(system.indexOf("Likes first principles."));
    expect(system).toContain("en-US");
  });

  it("escapes a stray shown_in_chat marker in the person information", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      { ...empty_user_context, person_information: "Likes <shown_in_chat> tags." },
      "",
    );
    expect(system).not.toContain("<shown_in_chat>");
    expect(system).toContain("`&lt;shown_in_chat&gt;`");
  });

  it("always renders the person-information heading (derived from the constant) even when the record exists but is empty", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      { ...empty_user_context, person_information: "" },
      "",
    );
    expect(system).toContain(`# ${person_information_heading}`);
    expect(system).toContain("(empty — nothing written here yet)");
  });

  it("places the notebook stance after the intent and before the user context", () => {
    const system = assemble_otis_system_prompt(
      { ...character_only_layers, notebook_stance: "NOTEBOOK_STANCE" },
      { ...empty_user_context, person_information: "Likes first principles." },
      "",
    );
    expect(system.indexOf("INTENT")).toBeLessThan(system.indexOf("NOTEBOOK_STANCE"));
    expect(system.indexOf("NOTEBOOK_STANCE")).toBeLessThan(system.indexOf("Likes first principles."));
  });
});

describe("assemble_otis_prompt", () => {
  const conversation: Message_param[] = [
    { role: "user", content: "Tell me about tides." },
  ];
  const base_input = {
    prose_layers: character_only_layers,
    user_context: empty_user_context,
    conversation,
    model: auxiliary_model,
    max_tokens: 1024,
    reasoning_effort: "high" as const,
    thinking_type: "adaptive" as const,
  };

  it("builds a Messages request carrying the composed system prompt and conversation", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.model).toBe(auxiliary_model);
    expect(request.max_tokens).toBe(1024);
    expect(request.system).toBe(
      `CHARACTER\n\n${otis_chat_legend_layer.trim()}\n\nINTENT`,
    );
    expect(request.messages).toEqual(conversation);
  });

  it("omits the tools field when no tools are passed", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.tools).toBeUndefined();
  });

  it("includes the tools field when tools are passed alongside", () => {
    const tools: Tool_union[] = [
      { name: "play_sound_effect", input_schema: { type: "object" } },
    ];
    const request = assemble_otis_prompt({ ...base_input, tools });
    expect(request.tools).toEqual(tools);
  });
});
