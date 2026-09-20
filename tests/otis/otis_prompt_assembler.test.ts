import { describe, it, expect } from "vitest";

import { auxiliary_model, thinking_binding_controls_beta } from "@src/anthropic/anthropic_models";
import type { Message_param, Tool_union } from "@src/anthropic/anthropic_types";
import {
  assemble_otis_system_prompt,
  assemble_otis_prompt,
  type Otis_prose_layers,
} from "@src/otis/otis_prompt_assembler";
import { otis_chat_legend_layer } from "@src/otis/otis_prose_layers";

const character_only_layers: Otis_prose_layers = {
  character: "CHARACTER",
  intent: "INTENT",
  notebook_stance: "",
};

describe("assemble_otis_system_prompt", () => {
  it("composes character then intent, in that order, with no legend override given", () => {
    const system = assemble_otis_system_prompt(character_only_layers, null, "");
    expect(system).toBe("CHARACTER\n\nINTENT");
  });

  it("composes character then the chat legend then intent, in that order", () => {
    const system = assemble_otis_system_prompt(character_only_layers, null, "CHAT_LEGEND");
    expect(system).toBe("CHARACTER\n\nCHAT_LEGEND\n\nINTENT");
  });

  it("carries the real chat legend layer by default, so a caller can never omit it", () => {
    const system = assemble_otis_system_prompt(character_only_layers, null);
    expect(system).toContain(otis_chat_legend_layer.trim());
  });

  it("places the notebook stance after the intent", () => {
    const system = assemble_otis_system_prompt(
      { ...character_only_layers, notebook_stance: "NOTEBOOK_STANCE" },
      null,
      "",
    );
    expect(system.indexOf("INTENT")).toBeLessThan(system.indexOf("NOTEBOOK_STANCE"));
  });

  it("appends nothing when the language hint is null or blank", () => {
    expect(assemble_otis_system_prompt(character_only_layers, null, "")).toBe(
      assemble_otis_system_prompt(character_only_layers, "   ", ""),
    );
    expect(assemble_otis_system_prompt(character_only_layers, "   ", "")).toBe(
      "CHARACTER\n\nINTENT",
    );
  });

  it("appends a <language_hint> section after the prose when a hint is given", () => {
    const system = assemble_otis_system_prompt(character_only_layers, "German", "");
    expect(system).toBe(
      "CHARACTER\n\nINTENT\n\n" +
        "<language_hint>\n\n" +
        "Preferred reply language (a soft hint, mixed-mode welcome): German\n\n" +
        "</language_hint>",
    );
  });
});

describe("assemble_otis_prompt", () => {
  const conversation: Message_param[] = [
    { role: "user", content: "Tell me about tides." },
  ];
  const base_input = {
    prose_layers: character_only_layers,
    language_hint: null,
    conversation,
    model: auxiliary_model,
    max_tokens: 1024,
    reasoning_effort: "high" as const,
    thinking_type: "adaptive" as const,
    cache_enabled: true,
    cache_TTL: "1h" as const,
  };

  it("builds a Messages request carrying the composed system prompt and conversation", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.model).toBe(auxiliary_model);
    expect(request.max_tokens).toBe(1024);
    expect(request.system).toEqual([
      {
        type: "text",
        text: `CHARACTER\n\n${otis_chat_legend_layer.trim()}\n\nINTENT`,
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ]);
    expect(request.messages).toEqual(conversation);
  });

  it("carries the language hint into the composed system prompt", () => {
    const request = assemble_otis_prompt({ ...base_input, language_hint: "German", tools: [] });
    expect(request.system).toEqual([
      {
        type: "text",
        text:
          `CHARACTER\n\n${otis_chat_legend_layer.trim()}\n\nINTENT\n\n` +
          "<language_hint>\n\n" +
          "Preferred reply language (a soft hint, mixed-mode welcome): German\n\n" +
          "</language_hint>",
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ]);
  });

  it("sets the stable-prefix cache marker on the system block", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    const system = request.system as { cache_control?: unknown }[];
    expect(system).toHaveLength(1);
    expect(system[0].cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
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

  it("sets a top-level, 1h cache breakpoint on every request", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
  });

  it("uses the configured TTL for both cache markers", () => {
    const request = assemble_otis_prompt({ ...base_input, cache_TTL: "5m", tools: [] });
    const system = request.system as { cache_control?: unknown }[];
    expect(system[0].cache_control).toEqual({ type: "ephemeral", ttl: "5m" });
    expect(request.cache_control).toEqual({ type: "ephemeral", ttl: "5m" });
  });

  it("omits cache_control entirely, on both the system block and the top level, when caching is disabled", () => {
    const request = assemble_otis_prompt({ ...base_input, cache_enabled: false, tools: [] });
    const system = request.system as { cache_control?: unknown }[];
    expect(system[0].cache_control).toBeUndefined();
    expect(request.cache_control).toBeUndefined();
  });

  it("sends an explicit thinking display, never left to the API's own default", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.thinking).toEqual({
      type: "adaptive",
      display: "omitted",
      block_binding: { prefix_mismatch_behavior: "drop_block" },
    });
  });

  it("carries the thinking-binding beta on every request it builds", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.betas).toEqual([thinking_binding_controls_beta]);
  });

  it("sets the drop_block behaviour on the thinking config's binding field", () => {
    const request = assemble_otis_prompt({ ...base_input, tools: [] });
    expect(request.thinking?.block_binding?.prefix_mismatch_behavior).toBe("drop_block");
  });
});
