import { describe, it, expect } from "vitest";

import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import { otis_model } from "@src/anthropic/anthropic_models";
import type {
  Message_create_params,
  Named_tool_union,
  Tool,
  Tool_use_block,
} from "@src/anthropic/anthropic_types";
import { otis_chat_legend_layer } from "@src/otis/otis_prose_layers";
import { run_otis_turn, type Run_otis_turn_options } from "@src/otis/run_otis_turn";
import { otis_tool_bundles, type Tool_bundle } from "@src/otis/tool_composition";

function tool(name: string): Tool {
  return { name, description: name, input_schema: { type: "object", properties: {} } } as Tool;
}

// system is now a cache-marked text-block array; recover its text for readable assertions below.
function system_text(request: Message_create_params): string {
  const system = request.system;
  if (typeof system === "string") return system;
  return (system ?? []).map((block) => block.text).join("");
}

function base_options(extra_tool_bundles: Tool_bundle[] = []): Run_otis_turn_options {
  return {
    api_key: "test-key",
    prose_layers: {
      character: "CHARACTER",
      intent: "INTENT",
      notebook_stance: "",
    },
    language_hint: null,
    conversation_opening: [],
    standing_note: null,
    replayed_turns: [],
    new_user_message: { role: "user", content: "Tell me about tides." },
    tool_bundles: [...otis_tool_bundles("user-1"), ...extra_tool_bundles],
    model: otis_model,
    max_tokens: 512,
    reasoning_effort: "low",
    thinking_type: "adaptive",
  };
}

const reply_ready: Otis_reply_outcome = {
  status: "reply_ready",
  reply_text: "hello",
  entries: [],
  messages: [],
  message_id: "msg_1",
};

describe("run_otis_turn", () => {
  it("composes the notebook and person-information tools alongside any extras, in order", async () => {
    const extra: Tool_bundle = {
      tools: [tool("end_meeting")],
      dispatch: async () => ({ text: "", is_error: false }),
    };
    let seen_tool_names: string[] = [];
    await run_otis_turn(base_options([extra]), async (_api_key, request) => {
      seen_tool_names = ((request.tools ?? []) as Named_tool_union[]).map((each) => each.name);
      return reply_ready;
    });
    expect(seen_tool_names).toEqual([
      "notebook_page_titles",
      "notebook_read_page",
      "notebook_create_page",
      "notebook_write_page",
      "notebook_delete_page",
      "person_information_write",
      "end_meeting",
    ]);
  });

  it("assembles the request from the prose layers, conversation, and model options", async () => {
    let seen_request: Message_create_params | null = null;
    await run_otis_turn(base_options(), async (_api_key, request) => {
      seen_request = request;
      return reply_ready;
    });
    expect(seen_request).not.toBeNull();
    expect(seen_request!.model).toBe(otis_model);
    expect(seen_request!.max_tokens).toBe(512);
    expect(system_text(seen_request!)).toBe(`CHARACTER\n\n${otis_chat_legend_layer.trim()}\n\nINTENT`);
    expect(seen_request!.messages).toEqual([{ role: "user", content: "Tell me about tides." }]);
  });

  it("composes the conversation in slot order: opening, note, replayed turns, prompt", async () => {
    const conversation_opening = [{ role: "user" as const, content: "topic opening" }];
    const standing_note = { role: "assistant" as const, content: "the note" };
    const replayed_turns = [
      { role: "user" as const, content: "earlier question" },
      { role: "assistant" as const, content: "earlier reply" },
    ];
    let seen_request: Message_create_params | null = null;
    await run_otis_turn(
      { ...base_options(), conversation_opening, standing_note, replayed_turns },
      async (_api_key, request) => {
        seen_request = request;
        return reply_ready;
      },
    );
    expect(seen_request!.messages).toEqual([
      ...conversation_opening,
      standing_note,
      ...replayed_turns,
      { role: "user", content: "Tell me about tides." },
    ]);
  });

  it("omits the standing note's slot entirely, rather than leaving a gap, when it is null", async () => {
    const conversation_opening = [{ role: "user" as const, content: "topic opening" }];
    const replayed_turns = [{ role: "user" as const, content: "earlier question" }];
    let seen_request: Message_create_params | null = null;
    await run_otis_turn(
      { ...base_options(), conversation_opening, replayed_turns },
      async (_api_key, request) => {
        seen_request = request;
        return reply_ready;
      },
    );
    expect(seen_request!.messages).toEqual([
      ...conversation_opening,
      ...replayed_turns,
      { role: "user", content: "Tell me about tides." },
    ]);
  });

  it("moves the standing note's slot to after a compaction block in the replayed turns", async () => {
    const conversation_opening = [{ role: "user" as const, content: "topic opening" }];
    const standing_note = { role: "assistant" as const, content: "the note" };
    const compaction_message = {
      role: "assistant" as const,
      content: [{ type: "compaction" as const, content: "summary", encrypted_content: "opaque" }],
    };
    const replayed_turns = [
      { role: "user" as const, content: "earlier question" },
      compaction_message,
      { role: "user" as const, content: "later question" },
    ];
    let seen_request: Message_create_params | null = null;
    await run_otis_turn(
      { ...base_options(), conversation_opening, standing_note, replayed_turns },
      async (_api_key, request) => {
        seen_request = request;
        return reply_ready;
      },
    );
    expect(seen_request!.messages).toEqual([
      ...conversation_opening,
      replayed_turns[0],
      compaction_message,
      standing_note,
      replayed_turns[2],
      { role: "user", content: "Tell me about tides." },
    ]);
  });

  it("carries a given language hint into the assembled system prompt", async () => {
    let seen_request: Message_create_params | null = null;
    await run_otis_turn({ ...base_options(), language_hint: "German" }, async (_api_key, request) => {
      seen_request = request;
      return reply_ready;
    });
    expect(system_text(seen_request!)).toBe(
      `CHARACTER\n\n${otis_chat_legend_layer.trim()}\n\nINTENT\n\n` +
        "<language_hint>\n\n" +
        "Preferred reply language (a soft hint, mixed-mode welcome): German\n\n" +
        "</language_hint>",
    );
  });

  it("routes a dispatched tool call to the bundle that owns it", async () => {
    const dispatched: string[] = [];
    const extra: Tool_bundle = {
      tools: [tool("end_meeting")],
      dispatch: async (tool_use) => {
        dispatched.push(tool_use.name);
        return { text: "closed", is_error: false };
      },
    };
    await run_otis_turn(base_options([extra]), async (_api_key, _request, dispatch) => {
      await dispatch({ type: "tool_use", id: "t1", name: "end_meeting", input: {} } as Tool_use_block);
      return reply_ready;
    });
    expect(dispatched).toEqual(["end_meeting"]);
  });

  it("passes the api key through and returns the injected runner's outcome verbatim", async () => {
    let seen_api_key = "";
    const outcome = await run_otis_turn(base_options(), async (api_key) => {
      seen_api_key = api_key;
      return { status: "request_unreachable", entries: [], message: "boom", messages: [], message_id: null };
    });
    expect(seen_api_key).toBe("test-key");
    expect(outcome).toEqual({
      status: "request_unreachable",
      entries: [],
      message: "boom",
      messages: [],
      message_id: null,
    });
  });
});
