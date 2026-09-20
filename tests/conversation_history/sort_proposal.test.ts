import { describe, it, expect } from "vitest";

import sort_proposal_instruction_source from "@src/conversation_history/prompts/sort_proposal_instruction.md?raw";
import type { Call_model_options } from "@src/anthropic/call_model";
import type { Message } from "@src/anthropic/anthropic_types";
import {
  build_sort_proposal_context,
  build_sort_proposal_instruction,
  parse_sort_proposal,
  request_sort_proposal,
  sort_proposal_instruction_keys,
} from "@src/conversation_history/sort_proposal";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation } from "@src/storage/conversation_store";

function conversation(conversation_id: string, extra: Partial<Stored_conversation> = {}): Stored_conversation {
  return {
    conversation_id,
    user_id: "u1",
    intent_id: "discuss",
    created_at: "2026-03-12T12:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [
      {
        turn_id: "t1",
        intent_id: "discuss",
        user_prompt: "Why do tides happen?",
        turn_status: "complete",
        created_at: "2026-03-12T12:00:00.000Z",
        messages: [
          { role: "user", content: "Why do tides happen?" },
          { role: "assistant", content: "The moon pulls the near side harder than the far side." },
        ],
      },
    ],
    ...extra,
  };
}

const physics: Stored_conversation_category = {
  category_id: "physics",
  user_id: "u1",
  name: "Physics",
  created_at: "2026-02-01T12:00:00.000Z",
};

function message_with_text(text: string): Message {
  return { content: [{ type: "text", text }] } as unknown as Message;
}

describe("sort_proposal — parse_sort_proposal", () => {
  it("accepts a proposal with a title and a category, trimming every field", () => {
    expect(parse_sort_proposal({ title: " Tides ", summary: " The moon. ", category: " Physics " })).toEqual({
      title: "Tides",
      summary: "The moon.",
      category: "Physics",
    });
  });

  it("allows an empty summary", () => {
    expect(parse_sort_proposal({ title: "Tides", summary: "", category: "Physics" })?.summary).toBe("");
  });

  it("rejects a blank title or category, a missing field, and a non-object", () => {
    expect(parse_sort_proposal({ title: "  ", summary: "", category: "Physics" })).toBeNull();
    expect(parse_sort_proposal({ title: "Tides", summary: "", category: "" })).toBeNull();
    expect(parse_sort_proposal({ title: "Tides", category: "Physics" })).toBeNull();
    expect(parse_sort_proposal("Tides")).toBeNull();
    expect(parse_sort_proposal(null)).toBeNull();
  });
});

describe("sort_proposal — build_sort_proposal_context", () => {
  it("carries the overview without the conversation being sorted, then its abbreviated transcript", () => {
    const sorted = conversation("tides");
    const other = conversation("black_holes", { category_id: "physics", title: "Black holes" });
    const context = build_sort_proposal_context(sorted, [sorted, other], [physics]);
    expect(context).toContain("Conversation history overview:\n## Physics\n- [2026-03-12] Black holes (conversation_id: black_holes)");
    expect(context).not.toContain("conversation_id: tides");
    expect(context).toContain("Conversation to sort:\nPerson: Why do tides happen?\nOtis: The moon pulls");
  });
});

describe("sort_proposal — request_sort_proposal", () => {
  const sorted = conversation("tides");

  it("returns the parsed proposal from a structured-output reply on the auxiliary model", async () => {
    let seen_options: Call_model_options | null = null;
    const outcome = await request_sort_proposal(
      "key",
      sorted,
      [sorted],
      [physics],
      "German",
      async (_api_key, options) => {
        seen_options = options;
        return {
          status: "message_ready",
          message: message_with_text(JSON.stringify({ title: "Tides", summary: "The moon.", category: "Physics" })),
        };
      },
    );
    expect(outcome).toEqual({ status: "proposed", proposal: { title: "Tides", summary: "The moon.", category: "Physics" } });
    expect(seen_options!.output_format?.type).toBe("json_schema");
    expect(seen_options!.instruction).toBe(build_sort_proposal_instruction("German"));
  });

  it("reports a refusal as refused", async () => {
    const outcome = await request_sort_proposal("key", sorted, [sorted], [], "German", async () => ({ status: "refused" }));
    expect(outcome).toEqual({ status: "refused" });
  });

  it("reports a request failure with its detail", async () => {
    const outcome = await request_sort_proposal("key", sorted, [sorted], [], "German", async () => ({
      status: "request_failed",
      detail: "offline",
    }));
    expect(outcome).toEqual({ status: "failed", detail: "offline" });
  });

  it("reports an unparseable reply as failed", async () => {
    const outcome = await request_sort_proposal("key", sorted, [sorted], [], "German", async () => ({
      status: "message_ready",
      message: message_with_text("not json"),
    }));
    expect(outcome.status).toBe("failed");
  });
});

describe("sort_proposal — the authored markdown", () => {
  it("every placeholder in the instruction is one of the declared keys", () => {
    const placeholders = [...sort_proposal_instruction_source.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
    for (const placeholder of placeholders) {
      expect(
        (sort_proposal_instruction_keys as readonly string[]).includes(placeholder),
        `instruction uses {{${placeholder}}} with no matching key`,
      ).toBe(true);
    }
  });
});

describe("sort_proposal — build_sort_proposal_instruction", () => {
  it("fills the language slot and leaves no placeholder unfilled", () => {
    const instruction = build_sort_proposal_instruction("German");
    expect(instruction).toContain("Write the title, the summary, and a new category name in German.");
    expect(instruction).not.toContain("{{");
  });
});
