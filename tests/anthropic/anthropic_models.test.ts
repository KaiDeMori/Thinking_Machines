import { describe, it, expect } from "vitest";

import {
  auxiliary_model,
  missing_configured_model_ids,
  otis_model,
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
