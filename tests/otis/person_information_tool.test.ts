import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { create_person_information_dispatch, evaluate_person_information_tool } from "@src/otis/person_information_tool";
import { direct_otis_tool_storage } from "@src/otis/otis_tool_storage";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import { person_information_heading, read_person_information } from "@src/storage/person_information_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

describe("evaluate_person_information_tool", () => {
  it("writes the whole read of the person", () => {
    const evaluation = evaluate_person_information_tool(
      call("person_information_write", { full_content: "Likes first principles." }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.result.text).toContain(person_information_heading);
    expect(evaluation.effect).toEqual({ kind: "write", content: "Likes first principles." });
  });

  it("accepts an empty write, since the record is born empty", () => {
    const evaluation = evaluate_person_information_tool(
      call("person_information_write", { full_content: "" }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.effect).toEqual({ kind: "write", content: "" });
  });

  it("errors and writes nothing when full_content is missing", () => {
    const evaluation = evaluate_person_information_tool(call("person_information_write", {}));
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });

  it("rejects an unrelated tool name", () => {
    const evaluation = evaluate_person_information_tool(
      call("notebook_write_page", { full_content: "x" }),
    );
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });
});

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("create_person_information_dispatch — the meeting's direct writes land immediately", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("a dispatched write lands in storage at once, with no turn to commit it", async () => {
    const dispatch = create_person_information_dispatch("u1", direct_otis_tool_storage);
    await dispatch(call("person_information_write", { full_content: "Likes first principles." }));
    expect(await read_person_information("u1")).toBe("Likes first principles.");
  });

  it("a second dispatched write replaces the first at once", async () => {
    const dispatch = create_person_information_dispatch("u1", direct_otis_tool_storage);
    await dispatch(call("person_information_write", { full_content: "first read" }));
    await dispatch(call("person_information_write", { full_content: "revised read" }));
    expect(await read_person_information("u1")).toBe("revised read");
  });
});
