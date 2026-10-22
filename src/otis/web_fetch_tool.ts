import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import { otis_thinking_type, type Online_model_id } from "../anthropic/anthropic_models";
import type { Message_param, Tool, Tool_use_block, Web_fetch_tool_result_block } from "../anthropic/anthropic_types";
import { call_model } from "../anthropic/call_model";
import { read_default_conversation_settings } from "../storage/technical_config_storage";
import type { Tool_bundle } from "./tool_composition";

export const web_fetch_tool_name = "web_fetch";

// The whole result for a PDF source: one sentence, and nothing of the PDF.
export const PDF_source_result_text = "PDF content detected.";

// The output cap of the fetch request, 8,000 tokens. Under adaptive thinking max_tokens bounds the thinking and the reply together, and the fetch request thinks as the conversation turn does, so the cap leaves room for a thinking block at the highest selectable reasoning effort, the call of the native web_fetch, and the one-word reply. A cap is a ceiling, never a spend; a cap hit before the call leaves the page unfetched.
export const fetch_web_page_max_tokens = 8_000;

// The URL follows on its own line, as the context of the request: the native web_fetch fetches only a URL that the request holds.
const fetch_web_page_instruction = "Fetch the page at the URL below with web_fetch, then reply with the one word: fetched.";

type Web_fetch_error_code = Extract<
  Web_fetch_tool_result_block["content"],
  { type: "web_fetch_tool_result_error" }
>["error_code"];

// One sentence per error code of the native web_fetch. Keyed by the whole union, so a code the SDK adds fails the type check until it has its sentence.
const web_fetch_error_sentences: Readonly<Record<Web_fetch_error_code, string>> = {
  invalid_tool_input: "The page could not be fetched: the fetch did not accept its input.",
  url_too_long: "The page could not be fetched: its URL is too long.",
  url_not_allowed: "The page could not be fetched: its URL is not allowed.",
  url_not_in_prior_context: "The page could not be fetched: its URL did not appear in the fetch request.",
  url_not_accessible: "The page could not be fetched: its URL is not accessible.",
  unsupported_content_type: "The page could not be fetched: its content type is not supported.",
  too_many_requests: "The page could not be fetched: too many fetch requests were made in a short time.",
  max_uses_exceeded: "The page could not be fetched: the fetch reached its maximum number of uses.",
  unavailable: "The page could not be fetched: the fetch is unavailable.",
};

// A code the server sends and the SDK does not declare yet gets a sentence that names it.
function web_fetch_error_sentence(error_code: string): string {
  return Object.hasOwn(web_fetch_error_sentences, error_code)
    ? web_fetch_error_sentences[error_code as Web_fetch_error_code]
    : `The page could not be fetched: the fetch failed with the error code '${error_code}'.`;
}

/**
 * The native tool seam: a web_fetch_tool_result block in, the result of the custom web_fetch out. The fetch tool and the web_page kind of flow_stream both reach it through fetch_web_page.
 * A text source gives the page's labelled header, the title when the page has one and the URL, as conversation_history_read heads its transcript, then a blank line and the page text, whole. Nothing is capped, so the result has no frame line.
 * A text source whose text is empty, or whitespace alone, gives one sentence as an error, in the shape of the sentence flow_stream gives for an empty manual or notebook page.
 * Only a text source crosses: the other source the API declares is a PDF, base64-encoded, and it gives one sentence as an error.
 * A fetch error gives the sentence of its error code.
 */
export function interpret_web_fetch_tool_result(block: Web_fetch_tool_result_block): Text_tool_result {
  const fetched = block.content;
  if (fetched.type === "web_fetch_tool_result_error") {
    return { text: web_fetch_error_sentence(fetched.error_code), is_error: true };
  }
  const { source, title } = fetched.content;
  if (source.type !== "text") return { text: PDF_source_result_text, is_error: true };
  if (source.data.trim() === "") {
    return { text: `The page at '${fetched.url}' could not be read: its text is empty.`, is_error: true };
  }
  const trimmed_title = (title ?? "").trim();
  const header_lines =
    trimmed_title === "" ? [`URL: ${fetched.url}`] : [`Title: ${trimmed_title}`, `URL: ${fetched.url}`];
  return { text: `${header_lines.join("\n")}\n\n${source.data}`, is_error: false };
}

// Every string a value holds, at any depth: the text of a custom tool's result, and the URLs, titles and texts of a native tool's result.
function strings_within(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings_within);
  if (typeof value === "object" && value !== null) return Object.values(value).flatMap(strings_within);
  return [];
}

// The texts of a message that the URL guard reads: a user message's text, and every tool result, a custom tool's tool_result block or a native tool's result block such as web_search_tool_result, whose type ends in _tool_result. An assistant message's own text, the recall message among them, is not read.
function texts_the_URL_guard_reads(message: Message_param): string[] {
  if (typeof message.content === "string") return message.role === "user" ? [message.content] : [];
  return message.content.flatMap((block) => {
    if (block.type === "text") return message.role === "user" ? [block.text] : [];
    return block.type === "tool_result" || block.type.endsWith("_tool_result") ? strings_within(block) : [];
  });
}

/**
 * The URL guard, the app's own check before any fetch: a URL is fetched only when it stands verbatim in the conversation so far, in the text of a user message or in a tool result. Otis's own text does not count, so a URL Otis composed is not fetched.
 * The native web_fetch has the same check, url_not_in_prior_context, and the fetch request's text holds the URL, so that check passes it; the app makes the check before the request instead.
 */
function conversation_holds_URL(conversation_so_far: readonly Message_param[], url: string): boolean {
  if (url === "") return false;
  return conversation_so_far.some((message) => texts_the_URL_guard_reads(message).some((text) => text.includes(url)));
}

// One call_model request on the model handed in, the model of the conversation, with the native web_fetch as its one tool, the thinking configuration and the reasoning effort of the conversation turn, and no loop on pause_turn. The request replays nothing, so it carries no thinking binding. It is made only for a URL that passes the URL guard. The first web_fetch_tool_result block of the reply crosses the native tool seam; a URL the guard stops, a reply without the block, a refusal and a failed request each give one sentence.
export async function fetch_web_page(
  api_key: string,
  model: Online_model_id,
  url: string,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  if (!conversation_holds_URL(conversation_so_far, url)) {
    return { text: "That URL is not in the conversation.", is_error: true };
  }
  const outcome = await call_model(api_key, {
    model,
    online: "web_fetch",
    effort: read_default_conversation_settings().reasoning_effort,
    thinking: otis_thinking_type,
    max_tokens: fetch_web_page_max_tokens,
    instruction: fetch_web_page_instruction,
    context: url,
  });
  if (outcome.status === "request_failed") {
    return { text: `The page at '${url}' was not fetched: the request failed.`, is_error: true };
  }
  if (outcome.status === "refused") {
    return { text: `The page at '${url}' was not fetched: the request was refused.`, is_error: true };
  }
  const fetch_result = outcome.message.content.find(
    (content_block): content_block is Web_fetch_tool_result_block => content_block.type === "web_fetch_tool_result",
  );
  if (!fetch_result) return { text: `The page at '${url}' was not fetched.`, is_error: true };
  return interpret_web_fetch_tool_result(fetch_result);
}

export const web_fetch_tool: Tool = {
  name: web_fetch_tool_name,
  description:
    "Fetch one web page by its URL. The result is the page's title, when it has one, and its URL, then a blank line, then the whole text of the page. When the page cannot be fetched, the result says so in one sentence.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      url: { type: "string", description: "The full URL of the web page, scheme included." },
    },
    required: ["url"],
  },
};

export async function evaluate_web_fetch(
  api_key: string,
  model: Online_model_id,
  tool_use: Tool_use_block,
  conversation_so_far: readonly Message_param[],
): Promise<Text_tool_result> {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (url === "") {
    return { text: "A web page needs its URL. Call web_fetch with the page's URL as url.", is_error: true };
  }
  return fetch_web_page(api_key, model, url, conversation_so_far);
}

// The fetch request runs with the turn's API key and on the conversation's model, both handed in as the ruse_generator's are. The URL guard reads the conversation so far, which the tool loop hands to the dispatch; a dispatch without it reads an empty conversation, in which no URL stands. The online realm couples this bundle into the conversation turn (realm_tools.ts).
export function web_fetch_tool_bundle(api_key: string, model: Online_model_id): Required<Tool_bundle> {
  return {
    tools: [web_fetch_tool],
    dispatch: async (tool_use, conversation_so_far = []) =>
      evaluate_web_fetch(api_key, model, tool_use, conversation_so_far),
  };
}
