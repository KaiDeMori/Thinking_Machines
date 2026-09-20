import { describe, it, expect } from "vitest";

import {
  auxiliary_model,
  code_execution_native_tools,
  missing_configured_model_ids,
  otis_conversation_thinking_config,
  otis_model,
  otis_reasoning_effort,
  otis_thinking_config,
  selectable_otis_model_ids,
  selectable_reasoning_efforts,
} from "@src/anthropic/anthropic_models";

describe("missing_configured_model_ids", () => {
  it("returns nothing when every configured id is present", () => {
    expect(
      missing_configured_model_ids(
        [otis_model, auxiliary_model],
        [otis_model, auxiliary_model, "claude-other"],
      ),
    ).toEqual([]);
  });

  it("lists a configured model absent from the catalog", () => {
    expect(missing_configured_model_ids([otis_model, auxiliary_model], [otis_model])).toEqual([
      auxiliary_model,
    ]);
  });

  it("lists both when the catalog is empty", () => {
    expect(missing_configured_model_ids([otis_model, auxiliary_model], [])).toEqual([
      otis_model,
      auxiliary_model,
    ]);
  });

  it("filters exactly the ids it is given, independent of the constants", () => {
    expect(missing_configured_model_ids(["claude-fable-5-1"], ["claude-other"])).toEqual([
      "claude-fable-5-1",
    ]);
    expect(missing_configured_model_ids(["claude-fable-5-1"], ["claude-fable-5-1"])).toEqual([]);
  });
});

describe("code_execution_native_tools", () => {
  it("declares the fixed, schema-less code execution tool", () => {
    expect(code_execution_native_tools).toEqual([
      { name: "code_execution", type: "code_execution_20260521" },
    ]);
  });
});

describe("selectable_otis_model_ids and selectable_reasoning_efforts — the dropdowns' full range", () => {
  it("lists every Online_model_id, including the default otis_model", () => {
    expect(selectable_otis_model_ids).toEqual(["claude-sonnet-5", "claude-opus-5", "claude-fable-5-1"]);
    expect(selectable_otis_model_ids).toContain(otis_model);
  });

  it("lists every reasoning effort, including the default otis_reasoning_effort", () => {
    expect(selectable_reasoning_efforts).toEqual(["low", "medium", "high", "xhigh", "max"]);
    expect(selectable_reasoning_efforts).toContain(otis_reasoning_effort);
  });
});

describe("otis_thinking_config", () => {
  it("stamps the explicit display value alongside adaptive thinking", () => {
    expect(otis_thinking_config("adaptive")).toEqual({ type: "adaptive", display: "omitted" });
  });

  it("carries no display field for disabled thinking, since the API rejects one there", () => {
    expect(otis_thinking_config("disabled")).toEqual({ type: "disabled" });
  });
});

describe("otis_conversation_thinking_config", () => {
  it("adds the binding field for adaptive thinking", () => {
    expect(otis_conversation_thinking_config("adaptive")).toEqual({
      type: "adaptive",
      display: "omitted",
      block_binding: { prefix_mismatch_behavior: "drop_block" },
    });
  });

  it("adds no binding field for disabled thinking", () => {
    expect(otis_conversation_thinking_config("disabled")).toEqual({ type: "disabled" });
  });

  it("leaves otis_thinking_config unchanged", () => {
    expect(otis_thinking_config("adaptive")).toEqual({ type: "adaptive", display: "omitted" });
  });
});
