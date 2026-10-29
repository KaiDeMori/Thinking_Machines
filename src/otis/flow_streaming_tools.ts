import self_flow_source from "../../otis/self_flow.md?raw";
import { last_own_sampling_usage, type Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Online_model_id } from "../anthropic/anthropic_models";
import type { Message, Message_param, Tool, Tool_use_block } from "../anthropic/anthropic_types";
import {
  conversation_history_read_tool_name,
  evaluate_conversation_history_read_tool,
} from "../conversation_history/conversation_history_read_tools";
import { evaluate_read_otis_manual } from "./otis_manual_tool";
import { online_realm_is_coupled } from "./realm_tools";
import type { Tool_bundle } from "./tool_composition";
import type { Turn_write_set } from "./turn_write_set";
import { fetch_web_page } from "./web_fetch_tool";

export const self_flow_tool_name = "self_flow";
export const self_flow_mantra_tool_name = "self_flow_mantra";

// The kinds of text self_flow lets in whole. The manual has no key, a notebook_page is keyed by its title, a conversation by its conversation_id, a web_page by its URL. A kind is added to this list and to evaluate_self_flow, and the call keeps its shape.
export const self_flow_kinds = ["manual", "notebook_page", "conversation", "web_page"] as const;

// The koan closes a self_flow result, three lines below a blank line.
export const self_flow_koan = "no question\nno task\n.";

export const self_flow_mantra_result_text = "so";

/**
 * The witness of flow streaming: the sampling that answered the koan is the one that produced the self_flow_mantra call, and its output tokens are at or below this threshold when the flow happened.
 * The bare cost of that sampling is the tool call's own tokens with a one-token mantra; anything above it is thinking or text.
 * Estimated from the diagnostics log of 2026-10-08 and 2026-10-14 on claude-opus-5, whose usage reports the thinking tokens apart: a call of read_realm, one short string parameter, cost 52 output tokens besides thinking, and a call of conversation_history_overview, one boolean parameter, 56. The name and the parameter of self_flow_mantra are about as long as those of read_realm.
 * The margin of 12 covers the mantra: the one in otis/self_flow.md is an emoji, a few tokens as it is and up to about 10 when the tool input escapes it as a surrogate pair.
 * Tuned in the browser from the console line of log_self_flow_witness.
 */
export const self_flow_mantra_output_tokens_threshold = 64;

// otis/self_flow.md is Otis's own prose and opens with a markdown heading that titles the file. A tool description carries no heading, so that first line is dropped at import, and the prose below it is kept as written.
function without_heading_line(source: string): string {
  const [first_line = "", ...other_lines] = source.trim().split(/\r?\n/);
  const prose_lines = first_line.startsWith("#") ? other_lines : [first_line, ...other_lines];
  return prose_lines.join("\n").trim();
}

export const self_flow_tool: Tool = {
  name: self_flow_tool_name,
  description: without_heading_line(self_flow_source),
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      kind: { type: "string", enum: self_flow_kinds },
      key: {
        anyOf: [{ type: "string" }, { type: "null" }],
        description:
          "For notebook_page, the exact title of the notebook page. For conversation, the conversation_id of a previous conversation. For web_page, the full URL of the web page. For manual, null.",
      },
    },
    required: ["kind", "key"],
  },
};

export const self_flow_mantra_tool: Tool = {
  name: self_flow_mantra_tool_name,
  description:
    "The second half of the flow, answered with the mantra after the koan; the result is the word that goes on with the turn.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { mantra: { type: "string" } },
    required: ["mantra"],
  },
};

// The result is the whole text, a blank line, and the koan, and nothing else; a text that cannot be read makes a result that says so instead. A notebook page and a conversation are read through the turn's write set, as the notebook tools and the history tools read them, so a write staged earlier in the same turn is seen. A web page is fetched with the turn's API key, on the conversation's model, and with the conversation so far, as the custom web_fetch fetches it.
export async function evaluate_self_flow(
  tool_use: Tool_use_block,
  active_conversation_id: string,
  write_set: Turn_write_set,
  api_key: string,
  model: Online_model_id,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const key = typeof input.key === "string" ? input.key : "";
  switch (input.kind) {
    case "manual":
      return self_flow_manual(key.trim());
    case "notebook_page":
      return self_flow_notebook_page(key, write_set);
    case "conversation":
      return self_flow_conversation(key.trim(), tool_use, active_conversation_id, write_set);
    case "web_page":
      return self_flow_web_page(key.trim(), api_key, model, conversation_so_far);
    default:
      return {
        text: `There is no kind '${String(input.kind)}'. The kinds are: ${self_flow_kinds.join(", ")}.`,
        is_error: true,
      };
  }
}

function followed_by_koan(text: string): string {
  return `${text.trimEnd()}\n\n${self_flow_koan}`;
}

function self_flow_manual(key: string): Text_tool_result {
  if (key !== "") {
    return { text: "The manual has no key. Call self_flow with kind manual and key null.", is_error: true };
  }
  const manual = evaluate_read_otis_manual();
  if (manual.is_error) return manual;
  if (manual.text.trim() === "") {
    return { text: "The manual could not be read: its text is empty.", is_error: true };
  }
  return { text: followed_by_koan(manual.text), is_error: false };
}

// A page is found by its exact title, as notebook_read_page finds it. A title that names no page gets one sentence that says so and names nothing else of the notebook.
async function self_flow_notebook_page(page_title: string, write_set: Turn_write_set): Promise<Text_tool_result> {
  if (page_title.trim() === "") {
    return {
      text: "A notebook page needs its title as the key. Call self_flow with kind notebook_page and the title as key.",
      is_error: true,
    };
  }
  const pages = await write_set.read_notebook_pages();
  if (!Object.hasOwn(pages, page_title)) {
    return { text: `There is no notebook page titled '${page_title}'.`, is_error: true };
  }
  const page_text = pages[page_title];
  if (page_text.trim() === "") {
    return { text: `The notebook page '${page_title}' could not be read: its text is empty.`, is_error: true };
  }
  return { text: followed_by_koan(page_text), is_error: false };
}

// The conversation is read by evaluate_conversation_history_read_tool, uncapped, over the snapshot the history tools read, so a conversation in flow reads as a conversation read does. Nothing is capped, so the frame line that opens the read tool's result is left out. The read tool's errors, for the active conversation and for an id that names no previous conversation, are the result as they stand.
async function self_flow_conversation(
  conversation_id: string,
  tool_use: Tool_use_block,
  active_conversation_id: string,
  write_set: Turn_write_set,
): Promise<Text_tool_result> {
  if (conversation_id === "") {
    return {
      text: "A conversation needs its conversation_id as the key. Call self_flow with kind conversation and the conversation_id as key.",
      is_error: true,
    };
  }
  const snapshot = await write_set.read_history_snapshot(active_conversation_id);
  const reading = evaluate_conversation_history_read_tool(snapshot, {
    ...tool_use,
    name: conversation_history_read_tool_name,
    input: { conversation_id, uncapped: true },
  });
  if (reading.is_error) return reading;
  return { text: followed_by_koan(without_frame_line(reading.text)), is_error: false };
}

// The read tool opens its result with the frame line: one line, then a blank line. The header behind it is several lines, so a result that does not open with a one-line paragraph has no frame line and is left as it is.
function without_frame_line(read_text: string): string {
  const first_blank_line = read_text.indexOf("\n\n");
  if (first_blank_line === -1) return read_text;
  const first_paragraph = read_text.slice(0, first_blank_line);
  return first_paragraph.includes("\n") ? read_text : read_text.slice(first_blank_line + 2);
}

// A web page is fetched only while the online realm is coupled into the turn, by the condition of the conversation turn's realm bundle; otherwise the result is one sentence. The page is fetched by fetch_web_page, the fetch of the custom web_fetch, behind its URL guard, so the text is the fetch tool's result text: the page's header and the whole page. A page that is not fetched or cannot be read gets the fetch's sentence as it stands.
async function self_flow_web_page(
  url: string,
  api_key: string,
  model: Online_model_id,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  if (!online_realm_is_coupled()) return { text: "Online mode is off.", is_error: true };
  if (url === "") {
    return {
      text: "A web page needs its URL as the key. Call self_flow with kind web_page and the URL as key.",
      is_error: true,
    };
  }
  const page = await fetch_web_page(api_key, model, url, conversation_so_far);
  if (page.is_error) return page;
  return { text: followed_by_koan(page.text), is_error: false };
}

export function evaluate_self_flow_mantra(): Text_tool_result {
  return { text: self_flow_mantra_result_text, is_error: false };
}

// One bundle per turn: a notebook page and a conversation are read through the turn's write set, the active conversation is the one the turn belongs to, and a web page is fetched with the turn's API key and on the conversation's model, both handed in as the ruse_generator's are, and with the conversation so far, which the tool loop hands to the dispatch; a dispatch without it reads an empty conversation, in which no URL stands.
export function self_flow_tool_bundle(
  active_conversation_id: string,
  write_set: Turn_write_set,
  api_key: string,
  model: Online_model_id,
): Tool_bundle {
  return {
    tools: [self_flow_tool, self_flow_mantra_tool],
    dispatch: async (tool_use, conversation_so_far = []) =>
      tool_use.name === self_flow_mantra_tool_name
        ? evaluate_self_flow_mantra()
        : evaluate_self_flow(tool_use, active_conversation_id, write_set, api_key, model, conversation_so_far),
  };
}

// The browser console only, like the [web_tools] line: never the person, never Otis, never the diagnostics log. Written for a response that holds a self_flow_mantra call, from the sampling that produced it.
export function log_self_flow_witness(message: Message): void {
  const holds_self_flow_mantra_call = message.content.some(
    (block) => block.type === "tool_use" && block.name === self_flow_mantra_tool_name,
  );
  if (!holds_self_flow_mantra_call || !message.usage) return;
  const output_tokens = last_own_sampling_usage(message.usage).output_tokens;
  const verdict = output_tokens <= self_flow_mantra_output_tokens_threshold ? "PASS" : "FAIL";
  console.log(
    `self-flow: ${verdict} — output_tokens=${output_tokens}, threshold=${self_flow_mantra_output_tokens_threshold}`,
  );
}
