import { describe, it, expect } from "vitest";

import {
  auxiliary_model,
  code_execution_native_tools,
  missing_configured_model_ids,
  otis_model,
  otis_thinking_config,
} from "@src/anthropic/anthropic_models";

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

describe("code_execution_native_tools", () => {
  it("declares the fixed, schema-less code execution tool", () => {
    expect(code_execution_native_tools).toEqual([
      { name: "code_execution", type: "code_execution_20260521" },
    ]);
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
