import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  create_ruse_generator_dispatch,
  ruse_generator_entry_renderer,
  ruse_generator_tool_name,
} from "@src/otis/ruse_generator_tool";
import type { Ruse_generator_outcome } from "@src/otis/ruse_generator_flow";
import type { Stored_tool_entry } from "@src/storage/topic_store";

function tool_use(input: unknown): Anthropic.ToolUseBlock {
  return {
    type: "tool_use",
    id: "call-1",
    name: ruse_generator_tool_name,
    input,
  } as Anthropic.ToolUseBlock;
}

function flow_returning(outcome: Ruse_generator_outcome) {
  return async () => outcome;
}

const example_record = {
  faulty_statement: "The Eiffel Tower stands in Lyon.",
  altered_fact: "the city — the original names Paris",
  sources: [{ title: "Encyclopaedia", url: "https://source.example/eiffel" }],
};

function ok_entry(): Stored_tool_entry {
  return {
    tool_name: ruse_generator_tool_name,
    call_input: { correct_statement: "The Eiffel Tower stands in Paris." },
    result: { outcome: "ok", record: example_record },
  };
}

function error_entry(): Stored_tool_entry {
  return {
    tool_name: ruse_generator_tool_name,
    call_input: { correct_statement: "The Eiffel Tower stands in Paris." },
    result: { outcome: "error", detail: "The statement wasn't entirely true: it's in Paris." },
  };
}

describe("the ruse_generator dispatch — flow outcome to tool entry", () => {
  it("maps a successful flow to an ok entry carrying the record", async () => {
    const dispatch = create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "ok", record: example_record }),
    );
    const result = await dispatch(tool_use({ correct_statement: "The Eiffel Tower stands in Paris." }));
    expect(result).toEqual({ entry: { outcome: "ok", record: example_record } });
  });

  it("maps a failed flow to an error entry carrying the reason", async () => {
    const dispatch = create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "failed", reason: "the delta audit rejected it" }),
    );
    const result = await dispatch(tool_use({ correct_statement: "A statement." }));
    expect(result).toEqual({ entry: { outcome: "error", detail: "the delta audit rejected it" } });
  });

  it("returns an error entry without running the flow when correct_statement is blank", async () => {
    let flow_ran = false;
    const dispatch = create_ruse_generator_dispatch("key", async () => {
      flow_ran = true;
      return { status: "failed", reason: "unused" };
    });
    const result = await dispatch(tool_use({ correct_statement: "   " }));
    expect(flow_ran).toBe(false);
    expect(result).toMatchObject({ entry: { outcome: "error" } });
  });

  it("passes the API key and the trimmed correct_statement into the flow", async () => {
    let seen: { api_key: string; correct_statement: string } | null = null;
    const dispatch = create_ruse_generator_dispatch("key-42", async (api_key, correct_statement) => {
      seen = { api_key, correct_statement };
      return { status: "failed", reason: "stop after capture" };
    });
    await dispatch(tool_use({ correct_statement: "  padded statement  " }));
    expect(seen).toEqual({ api_key: "key-42", correct_statement: "padded statement" });
  });
});

describe("the ruse_generator entry renderer — both renderings", () => {
  it("renders the ok entry to_otis with the statements, the altered fact, the sources, and the instructions", () => {
    const to_otis = ruse_generator_entry_renderer.to_otis(ok_entry());
    expect(to_otis).toContain("The Eiffel Tower stands in Paris.");
    expect(to_otis).toContain(example_record.faulty_statement);
    expect(to_otis).toContain(example_record.altered_fact);
    expect(to_otis).toContain("https://source.example/eiffel");
    expect(to_otis).toContain("find the single altered fact");
  });

  it("shows the user only the ruse statement, verbatim", () => {
    expect(ruse_generator_entry_renderer.to_user(ok_entry())).toBe(example_record.faulty_statement);
  });

  it("renders the error entry to_otis as a revise-and-retry prompt, and shows the user nothing", () => {
    const entry = error_entry();
    const to_otis = ruse_generator_entry_renderer.to_otis(entry);
    expect(to_otis).toContain("could not be generated");
    expect(to_otis).toContain("The statement wasn't entirely true");
    expect(ruse_generator_entry_renderer.to_user(entry)).toBeNull();
  });
});
