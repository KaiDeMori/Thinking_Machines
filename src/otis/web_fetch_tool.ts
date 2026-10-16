import type { Text_tool_result } from "../anthropic/anthropic_client_seam";
import type { Tool, Tool_use_block, Web_fetch_tool_result_block } from "../anthropic/anthropic_types";
import { call_model } from "../anthropic/call_model";
import { read_selected_otis_model } from "../storage/technical_config_storage";
import type { Tool_bundle } from "./tool_composition";

export const web_fetch_tool_name = "web_fetch";

// The whole result for a PDF source: one sentence, and nothing of the PDF.
export const PDF_source_result_text = "PDF content detected.";

// The output cap of the fetch request. It leaves room for the call of the native web_fetch and for the thinking a model does without a thinking configuration, as Fable does; the reply after the fetch is one word.
export const fetch_web_page_max_tokens = 1024;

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
  const trimmed_title = (title ?? "").trim();
  const header_lines =
    trimmed_title === "" ? [`URL: ${fetched.url}`] : [`Title: ${trimmed_title}`, `URL: ${fetched.url}`];
  return { text: `${header_lines.join("\n")}\n\n${source.data}`, is_error: false };
}

// One call_model request on the selected Otis model, with the native web_fetch as its one tool, no thinking configuration, and no loop on pause_turn. The first web_fetch_tool_result block of the reply crosses the seam; a reply without one, a refusal and a failed request each give one sentence.
export async function fetch_web_page(api_key: string, url: string): Promise<Text_tool_result> {
  const outcome = await call_model(api_key, {
    model: read_selected_otis_model(),
    online: "web_fetch",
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

export async function evaluate_web_fetch(api_key: string, tool_use: Tool_use_block): Promise<Text_tool_result> {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (url === "") {
    return { text: "A web page needs its URL. Call web_fetch with the page's URL as url.", is_error: true };
  }
  return fetch_web_page(api_key, url);
}

// The fetch request runs with the turn's API key, handed in as the ruse_generator's is. The online realm couples this bundle into the conversation turn (realm_tools.ts).
export function web_fetch_tool_bundle(api_key: string): Required<Tool_bundle> {
  return {
    tools: [web_fetch_tool],
    dispatch: async (tool_use) => evaluate_web_fetch(api_key, tool_use),
  };
}
