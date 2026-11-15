import Anthropic from "@anthropic-ai/sdk";

import {
  auxiliary_model,
  get_remembered_anthropic_models,
  missing_configured_model_ids,
  remember_anthropic_models,
} from "./anthropic_models";
import { anthropic_is_reachable } from "./anthropic_reachability";
import { announce_hidden_API_key_refusal, report_model_catalog_failure } from "./API_key_refusal";
import { remove_confirmed_invalid_API_key } from "./confirmed_invalid_API_key";
import type {
  Message,
  Message_create_params,
  Message_param,
  Refusal_stop_details,
  Text_block,
  Tool_result_block_param,
  Tool_use_block,
  Usage,
} from "./anthropic_types";
import {
  interpret_connection_failure,
  type Connection_failure,
  type Connection_test_outcome,
} from "./connection_outcome";
import {
  classify_model_response,
  classify_request_failure,
  is_stream_error_event,
  type Request_failure_outcome,
} from "./model_response_outcome";
import { log_model_error, log_model_request, log_model_response } from "../diagnostics/file_log";
import { create_logger } from "../diagnostics/otis_log";
import { log_web_tool_hits } from "./log_web_tool_hits";
import { record_model_usage, type Usage_context } from "./record_model_usage";
import { read_default_conversation_settings } from "../storage/technical_config_storage";

export function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
    dangerouslyAllowBrowser: true,
  });
}

/** A request's complete message, as a create call answers it. The request is sent as a stream, and the SDK accumulates its events into that message, since the SDK refuses a request without streaming whose max_tokens could outlast its timeout. */
export function stream_final_message(anthropic_client: Anthropic, request: Message_create_params): Promise<Message> {
  return anthropic_client.beta.messages.stream(request).finalMessage();
}

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  let models: Anthropic.ModelInfo[];
  try {
    models = await fetch_available_models(api_key);
  } catch (caught_error) {
    const failure = describe_caught_error(caught_error);
    const anthropic_answered = failure.http_status === null ? await anthropic_is_reachable() : undefined;
    return interpret_connection_failure(failure, anthropic_answered);
  }
  remember_anthropic_models(models);
  const missing_model_ids = missing_configured_model_ids(
    [read_default_conversation_settings().model, auxiliary_model],
    models.map((model) => model.id),
  );
  if (missing_model_ids.length > 0) {
    return { status: "models_missing", missing_model_ids };
  }
  return { status: "connection_ok" };
}

// On the error arm, `status` is the tool-specific resolved state — opaque here; the tool's renderer interprets it — and `detail` carries a reason where one exists.
export type Tool_entry_result =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status: string; detail: string };

export interface Tool_call_entry {
  tool_name: string;
  tool_use_id: string;
  call_input: unknown;
  result: Tool_entry_result;
}

// The main turn resolves into exactly one of these: a ready reply, or one of the failure states below. The tier-1 request failures reuse Request_failure_outcome's payload verbatim.
// On the ready reply, `messages` carries the turn's own contribution — everything appended beyond the replayed prefix it was handed — so a caller can persist the verbatim wire transcript, and `message_id` is the terminal response's own id. `request_tokens` is the size of the request that produced the reply, as the terminal response's usage reports it (request_tokens_of), and is absent when that response carried no usage.
export type Otis_reply_outcome =
  | {
      status: "reply_ready";
      reply_text: string;
      entries: Tool_call_entry[];
      messages: Message_param[];
      message_id: string;
      request_tokens?: number;
      first_round_request_tokens?: number;
      round_count?: number;
    }
  | {
      status: "reply_truncated";
      output_tokens?: number;
    }
  | {
      status: "reply_empty";
      content_block_types: string[];
    }
  | {
      status: "refused";
      category?: NonNullable<Refusal_stop_details["category"]>;
      explanation?: string;
    }
  | {
      status: "context_exhausted";
    }
  | {
      status: "tool_rounds_exhausted";
      round_limit: number;
    }
  | Request_failure_outcome;

// A concise, technical summary of a resolved turn, for the diagnostics log and status line — deliberately not the authored chat notice, so it stays terse English, free of persona.
export function describe_reply_failure(outcome: Otis_reply_outcome): string {
  switch (outcome.status) {
    case "reply_ready":
      return "reply ready";
    case "reply_truncated":
      return `reply cut off at the length limit${
        outcome.output_tokens == null ? "" : ` (${outcome.output_tokens} output tokens)`
      }`;
    case "reply_empty":
      return `reply carried no text (content blocks: ${
        outcome.content_block_types.join(", ") || "none"
      })`;
    case "refused":
      return `the model declined this turn${outcome.category ? ` (${outcome.category})` : ""}`;
    case "context_exhausted":
      return "the conversation outgrew the model's context window";
    case "tool_rounds_exhausted":
      return `tools were used past the ${outcome.round_limit}-round limit without finishing`;
    case "request_unreachable":
    case "access_rejected":
    case "provider_transient":
    case "request_invalid":
      return `${outcome.status}${
        outcome.http_status == null ? "" : ` (HTTP ${outcome.http_status})`
      }: ${outcome.message}`;
  }
}

// A single-shot reply (no tool loop): a refusal surfaces as its own outcome so a caller falls back rather than answering with the provider's decline prose, which a 200 otherwise folds into reply text. Every other 200 yields its extracted text; side-calls do not loop on tool_use, and a truncated reply is still usable.
export function interpret_single_shot_reply(message: Message): Otis_reply_outcome {
  const classified = classify_model_response(message);
  const messages: Message_param[] = [{ role: "assistant", content: message.content }];
  if (classified.status === "refused") {
    return classified;
  }
  return {
    status: "reply_ready",
    reply_text: extract_all_text(message),
    entries: [],
    messages,
    message_id: message.id,
  };
}

export async function request_otis_reply(
  api_key: string,
  request: Message_create_params,
  usage_context?: Usage_context,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  log_model_request({ round: 0, request });
  try {
    const message = await stream_final_message(anthropic_client, request);
    log_model_response({ round: 0, message });
    await record_model_usage(message, { purpose: "single_shot", ...usage_context, round: 0 });
    log_web_tool_hits(message);
    return interpret_single_shot_reply(message);
  } catch (caught_error) {
    log_model_error({ round: 0, error: caught_error });
    remove_confirmed_invalid_API_key(api_key, caught_error);
    return classify_request_failure(caught_error);
  }
}

export type Cache_keep_warm_outcome =
  | { kind: "kept_warm"; usage: Usage }
  | { kind: "refused"; detail: string };

/**
 * A cache keep-warm: the request re-sent with `max_tokens: 0`, so the server reads the cached
 * prefix, restarts its timer, and generates nothing. The request must be the one whose prefix the
 * cache holds, byte for byte: caching is a prefix match. Logged and recorded like any request,
 * under its own purpose, so the Usage page counts what it costs.
 */
export async function send_cache_keep_warm(
  api_key: string,
  request: Message_create_params,
  usage_context?: Usage_context,
): Promise<Cache_keep_warm_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  const keep_warm_request: Message_create_params = { ...request, max_tokens: 0 };
  log_model_request({ round: 0, request: keep_warm_request });
  try {
    const message = await anthropic_client.beta.messages.create(keep_warm_request);
    log_model_response({ round: 0, message });
    await record_model_usage(message, { purpose: "cache_keep_warm", ...usage_context, round: 0 });
    if (!message.usage) return { kind: "refused", detail: "The response carried no usage." };
    return { kind: "kept_warm", usage: message.usage };
  } catch (caught_error) {
    log_model_error({ round: 0, error: caught_error });
    remove_confirmed_invalid_API_key(api_key, caught_error);
    return { kind: "refused", detail: describe_request_failure(caught_error) };
  }
}

// A dispatch always returns the wire text and error flag for the tool_result block; one that also resolves to a persisted, structured record attaches it as `entry` — the wire text and the record can never disagree by construction, since the dispatch renders both from the same outcome.
export interface Text_tool_result {
  text: string;
  is_error: boolean;
}

export type Tool_result_payload = Text_tool_result | (Text_tool_result & { entry: Tool_entry_result });

// The conversation so far is every message of the tool loop when the call is dispatched, the response that holds the call last among them, so a native tool's result earlier in that response is in it. drive_tool_loop hands it to every dispatch; a dispatch that does not read it leaves it out of its parameters.
export type Tool_dispatch = (
  tool_use: Tool_use_block,
  conversation_so_far?: readonly Message_param[],
) => Promise<Tool_result_payload>;

// The container id of the last response rides on the next request while a tool called from the code execution sandbox waits for its result; without it the continuation is refused.
export type Message_creator = (messages: Message_param[], container_id?: string) => Promise<Message>;

// Called with each response of the tool loop, after it is logged and its usage recorded: a caller writes the console lines of its own tools here, so the loop itself stays tool-agnostic.
export type Response_observer = (message: Message) => void;

// Called with each round's request, as it goes out: a caller that must repeat the request byte for byte, the cache keep-warm, remembers it here.
export type Request_observer = (request: Message_create_params) => void;

const max_tool_rounds = 10;

const tool_turn_log = create_logger("tool-turn");

export async function drive_tool_loop(
  create_message: Message_creator,
  initial_messages: Message_param[],
  dispatch: Tool_dispatch,
): Promise<Otis_reply_outcome> {
  const messages: Message_param[] = [...initial_messages];
  const entries: Tool_call_entry[] = [];
  const own_contribution = (): Message_param[] => messages.slice(initial_messages.length);
  let container_id: string | undefined;
  let first_round_request_tokens: number | undefined;
  for (let round = 0; round < max_tool_rounds; round += 1) {
    let message: Message;
    try {
      message = await create_message(messages, container_id);
    } catch (caught_error) {
      return classify_request_failure(caught_error);
    }
    container_id = message.container?.id ?? undefined;
    if (round === 0 && message.usage) first_round_request_tokens = request_tokens_of(message.usage);
    const classified = classify_model_response(message);
    // A native tool (e.g. web_search) can run long enough that Anthropic pauses the turn server-side. Resuming is a re-call with the assistant content re-appended and no new user message — the same shape the model already used to carry on.
    if (classified.status === "pause") {
      messages.push({ role: "assistant", content: message.content });
      continue;
    }
    if (classified.status === "completed") {
      const reply_text = extract_all_text(message);
      if (!reply_text) {
        return { status: "reply_empty", content_block_types: message.content.map((block) => block.type) };
      }
      messages.push({ role: "assistant", content: message.content });
      return {
        status: "reply_ready",
        reply_text,
        entries,
        messages: own_contribution(),
        message_id: message.id,
        ...(message.usage ? { request_tokens: request_tokens_of(message.usage) } : {}),
        ...(first_round_request_tokens === undefined ? {} : { first_round_request_tokens }),
        round_count: round + 1,
      };
    }
    if (classified.status === "refused") {
      return {
        status: "refused",
        ...(classified.category ? { category: classified.category } : {}),
        ...(classified.explanation ? { explanation: classified.explanation } : {}),
      };
    }
    if (classified.status === "truncated") {
      return {
        status: "reply_truncated",
        ...(message.usage ? { output_tokens: message.usage.output_tokens } : {}),
      };
    }
    if (classified.status === "context_exhausted") {
      return { status: "context_exhausted" };
    }
    // On the last permitted round, running the requested tools would produce results the model never sees, since the turn ends here regardless, so this round is not dispatched.
    if (round === max_tool_rounds - 1) {
      return { status: "tool_rounds_exhausted", round_limit: max_tool_rounds };
    }
    const tool_results: Tool_result_block_param[] = [];
    const conversation_so_far: Message_param[] = [...messages, { role: "assistant", content: message.content }];
    // Dispatched one at a time, not in parallel: tools in a round may write the same store (the notebook), and sequential dispatch keeps those writes from racing.
    for (const block of message.content) {
      if (block.type !== "tool_use") continue;
      const result = await dispatch(block, conversation_so_far);
      if ("entry" in result) {
        entries.push({
          tool_name: block.name,
          tool_use_id: block.id,
          call_input: block.input,
          result: result.entry,
        });
      }
      tool_results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: result.text,
        is_error: result.is_error,
      });
    }
    messages.push(
      { role: "assistant", content: message.content },
      { role: "user", content: tool_results },
    );
  }
  // Reached only when every round up to the limit was a pause_turn resumption — the boundary check above already returns for a tool_use round.
  return { status: "tool_rounds_exhausted", round_limit: max_tool_rounds };
}

export async function run_otis_tool_turn(
  api_key: string,
  request: Message_create_params,
  dispatch: Tool_dispatch,
  usage_context?: Usage_context,
  observe_response?: Response_observer,
  observe_request?: Request_observer,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  // The request throw is caught inside drive_tool_loop, so no outer catch is needed here.
  let round = 0;
  const create_and_log_message: Message_creator = async (messages, container_id) => {
    // A snapshot, not the loop's live array, which grows with every round and ends with the reply once the loop is done.
    observe_request?.({ ...request, messages: [...messages] });
    // The conversation is logged as events (prompt at turn start, replies as responses, tool results as tool calls), so the request only contributes its envelope — logged once at the opening round, and only when it changed. Later rounds add no new envelope.
    if (round === 0) {
      log_model_request({ round, request, incremental: true });
    }
    try {
      const message: Message = await stream_final_message(anthropic_client, {
        ...request,
        messages,
        ...(container_id === undefined ? {} : { container: container_id }),
      });
      log_model_response({ round, message });
      // The diagnostics log holds only the shape of the response; this line is for the browser console, where sessions are verified.
      if (Array.isArray(message.input_transformations) && message.input_transformations.length > 0) {
        tool_turn_log.warn(
          `input_transformations — round ${round}`,
          { input_transformations: message.input_transformations },
        );
      }
      await record_model_usage(message, { purpose: "tool_turn", ...usage_context, round });
      log_web_tool_hits(message);
      observe_response?.(message);
      round += 1;
      return message;
    } catch (caught_error) {
      log_model_error({ round, error: caught_error });
      remove_confirmed_invalid_API_key(api_key, caught_error);
      await announce_hidden_API_key_refusal(api_key, caught_error);
      round += 1;
      throw caught_error;
    }
  };
  return drive_tool_loop(create_and_log_message, request.messages, dispatch);
}

export async function fetch_available_models(
  api_key: string,
): Promise<Anthropic.ModelInfo[]> {
  const anthropic_client = create_anthropic_client(api_key);
  const models: Anthropic.ModelInfo[] = [];
  for await (const model of anthropic_client.models.list()) {
    models.push(model);
  }
  return models;
}

// The catalog for the model control: the remembered one, else fetched once and remembered, with concurrent callers sharing the one fetch. A fetch that fails leaves nothing remembered, and the control shows the ids.
let catalog_fetch: Promise<Anthropic.ModelInfo[]> | null = null;

export function ensure_remembered_anthropic_models(api_key: string): Promise<Anthropic.ModelInfo[]> {
  const remembered = get_remembered_anthropic_models();
  if (remembered.length > 0) return Promise.resolve(remembered);
  if (catalog_fetch === null) {
    catalog_fetch = fetch_available_models(api_key)
      .then((models) => {
        remember_anthropic_models(models);
        return models;
      })
      .catch(async (caught_error: unknown) => {
        console.warn("[model control] the model catalog was not fetched; the ids stand in", caught_error);
        await report_model_catalog_failure(api_key, caught_error);
        return [];
      })
      .finally(() => {
        catalog_fetch = null;
      });
  }
  return catalog_fetch;
}

function extract_all_text(message: Message): string {
  return message.content
    .filter((block): block is Text_block => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

// The size of the request a response answered, in tokens, as the server reported it: input_tokens, cache_read_input_tokens and cache_creation_input_tokens together, the sum the usage report also takes, since all three count toward the context window. The sum is taken from the model's own last sampling (last_own_sampling_usage).
function request_tokens_of(usage: Usage): number {
  const counts = last_own_sampling_usage(usage);
  return (counts.input_tokens ?? 0) + (counts.cache_read_input_tokens ?? 0) + (counts.cache_creation_input_tokens ?? 0);
}

// The counts of the model's own last sampling in a response. When the server ran its own tool loop inside the response (web_search, web_fetch, code_execution), `iterations` holds one entry per sampling, and the SDK documents the last iteration as the one to read the true context window size from; an advisor or a compaction entry is never the model's own. Without iterations, the response's usage is that sampling's.
export function last_own_sampling_usage(usage: Usage) {
  const own_samplings = (usage.iterations ?? []).filter(
    (iteration) => iteration.type === "message" || iteration.type === "fallback_message",
  );
  return own_samplings.at(-1) ?? usage;
}

export function describe_request_failure(caught_error: unknown): string {
  if (is_stream_error_event(caught_error)) {
    return `The response stream ended with ${caught_error.type}: ${caught_error.message}`;
  }
  const interpreted = interpret_connection_failure(describe_caught_error(caught_error));
  if (interpreted.status === "request_failed") return interpreted.detail;
  return "Anthropic rejected the stored API key (HTTP 401). Re-check it on the configuration page.";
}

function describe_caught_error(caught_error: unknown): Connection_failure {
  if (caught_error instanceof Anthropic.APIError) {
    return { http_status: caught_error.status ?? null, detail: caught_error.message };
  }
  return {
    http_status: null,
    detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
  };
}
