import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  auxiliary_model,
  code_execution_native_tools,
  missing_configured_model_ids,
  otis_model,
  otis_model_supports_compaction,
} from "@src/anthropic/anthropic_models";

function model_with_compaction_support(supported: boolean | null): Anthropic.ModelInfo {
  return {
    id: otis_model,
    capabilities: {
      context_management: {
        clear_tool_uses_20250919: supported === null ? null : { supported },
      },
    },
  } as unknown as Anthropic.ModelInfo;
}

describe("missing_configured_model_ids", () => {
  it("returns nothing when both configured models are present", () => {
    expect(
      missing_configured_model_ids([otis_model, auxiliary_model, "claude-other"]),
    ).toEqual([]);
  });

  it("lists a configured model absent from the catalog", () => {
    expect(missing_configured_model_ids([otis_model])).toEqual([auxiliary_model]);
  });

  it("lists both when the catalog is empty", () => {
    expect(missing_configured_model_ids([])).toEqual([otis_model, auxiliary_model]);
  });
});

describe("otis_model_supports_compaction", () => {
  it("is true when the configured model reports compaction support", () => {
    expect(otis_model_supports_compaction([model_with_compaction_support(true)])).toBe(true);
  });

  it("is false when the configured model reports compaction as unsupported", () => {
    expect(otis_model_supports_compaction([model_with_compaction_support(false)])).toBe(false);
  });

  it("is false when clear_tool_uses_20250919 is null", () => {
    expect(otis_model_supports_compaction([model_with_compaction_support(null)])).toBe(false);
  });

  it("is false when capabilities is null", () => {
    const model = { id: otis_model, capabilities: null } as unknown as Anthropic.ModelInfo;
    expect(otis_model_supports_compaction([model])).toBe(false);
  });

  it("is false when the configured model is absent from the catalog", () => {
    expect(otis_model_supports_compaction([])).toBe(false);
  });
});

describe("code_execution_native_tools", () => {
  it("declares the fixed, schema-less code execution tool", () => {
    expect(code_execution_native_tools).toEqual([
      { name: "code_execution", type: "code_execution_20260521" },
    ]);
  });
});
