import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  assemble_otis_system_prompt,
  assemble_otis_prompt,
  type Otis_prose_layers,
  type Otis_user_context,
} from "@src/otis/otis_prompt_assembler";
import { notebook_reserved_page_title } from "@src/storage/notebook_store";

const character_only_layers: Otis_prose_layers = {
  character: "CHARACTER",
  intent: "INTENT",
  notebook_stance: "",
  active_activity: null,
};

const empty_user_context: Otis_user_context = {
  reserved_page: null,
  notebook_page_titles: null,
  user_situation: null,
  language_hint: null,
};

describe("assemble_otis_system_prompt", () => {
  it("composes character then intent, in that order", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      empty_user_context,
    );
    expect(system).toBe("CHARACTER\n\nINTENT");
  });

  it("omits the user-context section entirely when nothing is known (the M1 case)", () => {
    const system = assemble_otis_system_prompt(
      character_only_layers,
      empty_user_context,
    );
    expect(system).not.toContain("Who I'm thinking with");
    expect(system).not.toContain("situation");
  });

  it("renders the user-context fields that are present, after the intent", () => {
    const system = assemble_otis_system_prompt(character_only_layers, {
      reserved_page: "Likes first principles.",
      notebook_page_titles: null,
      user_situation: { location: "a quiet train", description: "calm, headphones on" },
      language_hint: "en-US",
    });
    expect(system.indexOf("INTENT")).toBeLessThan(system.indexOf("Likes first principles."));
    expect(system).toContain("a quiet train: calm, headphones on");
    expect(system).toContain("en-US");
  });

  it("always renders the reserved-page heading (derived from the constant) even when the page exists but is empty", () => {
    const system = assemble_otis_system_prompt(character_only_layers, {
      ...empty_user_context,
      reserved_page: "",
    });
    expect(system).toContain(`# ${notebook_reserved_page_title}`);
    expect(system).toContain("(empty — nothing written here yet)");
  });

  it("places the notebook stance after the intent and before the user context", () => {
    const system = assemble_otis_system_prompt(
      { ...character_only_layers, notebook_stance: "NOTEBOOK_STANCE" },
      { ...empty_user_context, reserved_page: "Likes first principles." },
    );
    expect(system.indexOf("INTENT")).toBeLessThan(system.indexOf("NOTEBOOK_STANCE"));
    expect(system.indexOf("NOTEBOOK_STANCE")).toBeLessThan(system.indexOf("Likes first principles."));
  });

  it("appends an active activity last when one is layered in", () => {
    const system = assemble_otis_system_prompt(
      { ...character_only_layers, active_activity: "FIND_THE_ERROR" },
      empty_user_context,
    );
    expect(system).toBe("CHARACTER\n\nINTENT\n\nFIND_THE_ERROR");
  });
});

describe("assemble_otis_prompt", () => {
  const conversation: Anthropic.MessageParam[] = [
    { role: "user", content: "Tell me about tides." },
  ];
  const base_input = {
    prose_layers: character_only_layers,
    user_context: empty_user_context,
    conversation,
    model: "claude-haiku-4-5",
    max_tokens: 1024,
  };

  it("builds a Messages request carrying the composed system prompt and conversation", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.model).toBe("claude-haiku-4-5");
    expect(request.max_tokens).toBe(1024);
    expect(request.system).toBe("CHARACTER\n\nINTENT");
    expect(request.messages).toEqual(conversation);
  });

  it("omits the tools field when no tools are passed", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.tools).toBeUndefined();
  });

  it("includes the tools field when tools are passed alongside", () => {
    const tools: NonNullable<Anthropic.MessageCreateParams["tools"]> = [
      { name: "play_sound_effect", input_schema: { type: "object" } },
    ];
    const request = assemble_otis_prompt({ ...base_input, tools });
    expect(request.tools).toEqual(tools);
  });
});
