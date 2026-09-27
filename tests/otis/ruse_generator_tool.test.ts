import { describe, it, expect } from "vitest";

import type { Tool_call_entry, Tool_entry_result } from "@src/anthropic/anthropic_client_seam";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import {
  create_ruse_generator_dispatch,
  ruse_generator_entry_renderer,
  ruse_generator_tool_name,
} from "@src/otis/ruse_generator_tool";
import type { Ruse_generator_outcome } from "@src/otis/ruse_generator_flow";
import type { Stored_tool_result } from "@src/storage/tool_result_store";

function tool_use(input: unknown): Tool_use_block {
  return {
    type: "tool_use",
    id: "call-1",
    name: ruse_generator_tool_name,
    input,
  } as Tool_use_block;
}

function flow_returning(outcome: Ruse_generator_outcome) {
  return async () => outcome;
}

const example_record = {
  faulty_statement: "The Eiffel Tower stands in Lyon.",
  altered_fact: "the city — the original names Paris",
  sources: [{ title: "Encyclopaedia", url: "https://source.example/eiffel" }],
};

// Shaped to satisfy both renderer parameter types at once — Tool_entry_renderer.to_otis takes the transient Tool_call_entry (call_input included), to_person takes the persisted Stored_tool_result (turn_id included, call_input dropped) — so one literal here covers both call sites below.
type Test_entry = Tool_call_entry & Pick<Stored_tool_result, "turn_id">;

function ok_entry(): Test_entry {
  return {
    turn_id: "turn-1",
    tool_use_id: "call-1",
    tool_name: ruse_generator_tool_name,
    call_input: { correct_statement: "The Eiffel Tower stands in Paris." },
    result: { outcome: "ok", record: example_record },
  };
}

function error_entry(status: string, detail?: string): Test_entry {
  return {
    turn_id: "turn-1",
    tool_use_id: "call-1",
    tool_name: ruse_generator_tool_name,
    call_input: { correct_statement: "The Eiffel Tower stands in Paris." },
    result: { outcome: "error", status, ...(detail ? { detail } : {}) },
  };
}

// The dispatch renders its own wire text by calling the renderer directly — this mirrors that call exactly, so the dispatch tests below verify delegation rather than re-deriving content.
function expected_text(call_input: unknown, result: Tool_entry_result): string {
  return ruse_generator_entry_renderer.to_otis({
    tool_name: ruse_generator_tool_name,
    tool_use_id: "call-1",
    call_input,
    result,
  });
}

describe("the ruse_generator dispatch — flow outcome to tool entry", () => {
  it("maps a successful flow to an ok entry carrying the record", async () => {
    const dispatch = create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "ok", record: example_record }),
    );
    const call_input = { correct_statement: "The Eiffel Tower stands in Paris." };
    const result = await dispatch(tool_use(call_input));
    const entry: Tool_entry_result = { outcome: "ok", record: example_record };
    expect(result).toEqual({ entry, text: expected_text(call_input, entry), is_error: false });
  });

  it("maps input_statement_faulty to an error entry carrying the status and reason", async () => {
    const dispatch = create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "input_statement_faulty", reason: "it's in Paris" }),
    );
    const call_input = { correct_statement: "A statement." };
    const result = await dispatch(tool_use(call_input));
    const entry: Tool_entry_result = {
      outcome: "error",
      status: "input_statement_faulty",
      detail: "it's in Paris",
    };
    expect(result).toEqual({ entry, text: expected_text(call_input, entry), is_error: true });
  });

  it("maps audit_delta_failed to an error entry carrying the status and reason", async () => {
    const dispatch = create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "audit_delta_failed", reason: "a second detail changed too" }),
    );
    const call_input = { correct_statement: "A statement." };
    const result = await dispatch(tool_use(call_input));
    const entry: Tool_entry_result = {
      outcome: "error",
      status: "audit_delta_failed",
      detail: "a second detail changed too",
    };
    expect(result).toEqual({ entry, text: expected_text(call_input, entry), is_error: true });
  });

  it("maps the payload-less failures to status-only error entries", async () => {
    const call_input = { correct_statement: "A statement." };
    const retries = await create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "retries_exhausted" }),
    )(tool_use(call_input));
    const retries_entry: Tool_entry_result = { outcome: "error", status: "retries_exhausted" };
    expect(retries).toEqual({
      entry: retries_entry,
      text: expected_text(call_input, retries_entry),
      is_error: true,
    });

    const refused = await create_ruse_generator_dispatch(
      "key",
      flow_returning({ status: "refused" }),
    )(tool_use(call_input));
    const refused_entry: Tool_entry_result = { outcome: "error", status: "refused" };
    expect(refused).toEqual({
      entry: refused_entry,
      text: expected_text(call_input, refused_entry),
      is_error: true,
    });
  });

  it("returns an input_statement_empty entry without running the flow when correct_statement is blank", async () => {
    let flow_ran = false;
    const dispatch = create_ruse_generator_dispatch("key", async () => {
      flow_ran = true;
      return { status: "retries_exhausted" };
    });
    const call_input = { correct_statement: "   " };
    const result = await dispatch(tool_use(call_input));
    expect(flow_ran).toBe(false);
    const entry: Tool_entry_result = { outcome: "error", status: "input_statement_empty" };
    expect(result).toEqual({ entry, text: expected_text(call_input, entry), is_error: true });
  });

  it("passes the API key and the trimmed correct_statement into the flow", async () => {
    let seen: { api_key: string; correct_statement: string } | null = null;
    const dispatch = create_ruse_generator_dispatch("key-42", async (api_key, correct_statement) => {
      seen = { api_key, correct_statement };
      return { status: "retries_exhausted" };
    });
    await dispatch(tool_use({ correct_statement: "  padded statement  " }));
    expect(seen).toEqual({ api_key: "key-42", correct_statement: "padded statement" });
  });
});

describe("the ruse_generator entry renderer — to_person", () => {
  it("answers the faulty statement alone, for a minimal ok entry", () => {
    const entry: Test_entry = {
      turn_id: "turn-1",
      tool_use_id: "call-1",
      tool_name: ruse_generator_tool_name,
      call_input: {},
      result: { outcome: "ok", record: { faulty_statement: "F" } },
    };
    expect(ruse_generator_entry_renderer.to_person(entry)).toBe("F");
  });
});

describe("the ruse_generator entry renderer — both renderings", () => {
  it("renders the ok entry to_otis with the statements, the altered fact, the sources, and the instructions", () => {
    const to_otis = ruse_generator_entry_renderer.to_otis(ok_entry());
    expect(to_otis).toContain("The Eiffel Tower stands in Paris.");
    expect(to_otis).toContain(example_record.faulty_statement);
    expect(to_otis).toContain(example_record.altered_fact);
    expect(to_otis).toContain("https://source.example/eiffel");
    expect(to_otis).toContain("uncover the one altered fact");
  });

  it("shows the person only the ruse statement, verbatim", () => {
    expect(ruse_generator_entry_renderer.to_person(ok_entry())).toBe(example_record.faulty_statement);
  });

  it("wraps the on-screen ruse statement in shown_in_chat markers, verbatim to the to_person rendering", () => {
    const entry = ok_entry();
    const shown = ruse_generator_entry_renderer.to_person(entry);
    expect(ruse_generator_entry_renderer.to_otis(entry)).toContain(
      `<shown_in_chat>\n${shown}\n</shown_in_chat>`,
    );
  });

  it("no longer embeds the ruse statement as a plain, unmarked line in the to_otis briefing", () => {
    const to_otis = ruse_generator_entry_renderer.to_otis(ok_entry());
    // The only occurrence of the statement is inside the wrapped block, never loose in the prose.
    const before_block = to_otis.slice(0, to_otis.indexOf("<shown_in_chat>"));
    expect(before_block).not.toContain(example_record.faulty_statement);
  });

  it("renders input_statement_faulty to_otis with the reason and a revise cue, and shows the person nothing", () => {
    const entry = error_entry("input_statement_faulty", "it's in Paris, not Lyon");
    const to_otis = ruse_generator_entry_renderer.to_otis(entry);
    expect(to_otis).toContain("not entirely true");
    expect(to_otis).toContain("it's in Paris, not Lyon");
    expect(ruse_generator_entry_renderer.to_person(entry)).toBeNull();
  });

  it("renders refused to_otis as a back-off, not a revise-and-retry", () => {
    expect(ruse_generator_entry_renderer.to_otis(error_entry("refused"))).toContain("safety filter");
    expect(ruse_generator_entry_renderer.to_person(error_entry("refused"))).toBeNull();
  });

  it("renders retries_exhausted to_otis as a technical retry", () => {
    expect(ruse_generator_entry_renderer.to_otis(error_entry("retries_exhausted"))).toContain(
      "technical problem",
    );
  });

  it("renders input_statement_empty and audit_delta_failed to their own sections", () => {
    expect(ruse_generator_entry_renderer.to_otis(error_entry("input_statement_empty"))).toContain(
      "needs the true statement",
    );
    expect(ruse_generator_entry_renderer.to_otis(error_entry("audit_delta_failed"))).toContain(
      "same statement",
    );
  });

  it("falls back to the technical section for an entry that carries no status", () => {
    const entry_without_status: Test_entry = {
      turn_id: "turn-1",
      tool_use_id: "call-1",
      tool_name: ruse_generator_tool_name,
      call_input: {},
      result: { outcome: "error", detail: "x" },
    };
    expect(ruse_generator_entry_renderer.to_otis(entry_without_status)).toContain("technical problem");
  });
});
