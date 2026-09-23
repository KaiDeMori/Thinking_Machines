import Anthropic from "@anthropic-ai/sdk";

import { auxiliary_model, missing_configured_model_ids, remember_anthropic_models } from "./anthropic_models";
import { remove_confirmed_invalid_API_key } from "./confirmed_invalid_API_key";
import type {
  Message,
  Message_create_params,
  Message_param,
  Refusal_stop_details,
  Text_block,
  Tool_result_block_param,
  Tool_use_block,
} from "./anthropic_types";
import {
  interpret_connection_failure,
  type Connection_failure,
  type Connection_test_outcome,
} from "./connection_outcome";
import {
  classify_model_response,
  classify_request_failure,
  type Request_failure_outcome,
} from "./model_response_outcome";
import { log_model_error, log_model_request, log_model_response } from "../diagnostics/file_log";
import { create_logger } from "../diagnostics/otis_log";
import { log_web_tool_hits } from "./log_web_tool_hits";
import { record_model_usage, type Usage_context } from "./record_model_usage";
import { read_selected_otis_model } from "../storage/technical_config_storage";

export function create_anthropic_client(api_key: string): Anthropic {
  return new Anthropic({
    apiKey: api_key,
    dangerouslyAllowBrowser: true,
  });
}

export async function verify_api_key_connection(
  api_key: string,
): Promise<Connection_test_outcome> {
  let models: Anthropic.ModelInfo[];
  try {
    models = await fetch_available_models(api_key);
  } catch (caught_error) {
    return interpret_connection_failure(describe_caught_error(caught_error));
  }
  remember_anthropic_models(models);
  const missing_model_ids = missing_configured_model_ids(
    [read_selected_otis_model(), auxiliary_model],
    models.map((model) => model.id),
  );
  if (missing_model_ids.length > 0) {
    return { status: "models_missing", missing_model_ids };
  }
  return { status: "connection_ok" };
}

// On the error arm, `status` is the tool-specific resolved state — opaque here; the tool's renderer interprets it — and `detail` carries a reason where one exists. A plain tool sets only `detail`.
export type Tool_entry_result =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status?: string; detail?: string };

export interface Tool_call_entry {
  tool_name: string;
  tool_use_id: string;
  call_input: unknown;
  result: Tool_entry_result;
}

// The main turn resolves into exactly one of these: a ready reply, or one of the failure states below. Every failure carries the tool entries already dispatched — and already shown in chat — before the turn failed, so persistence and replay reproduce the visible cards ahead of the failure notice. The tier-1 request failures reuse Request_failure_outcome's payload verbatim, adding only the entries.
// `messages` carries the turn's own contribution — everything appended beyond the replayed prefix it was handed — so a caller can persist the verbatim wire transcript alongside the derived fields above. `message_id` is the terminal response's own id, null when no response came back (the request-failure arms).
export type Otis_reply_outcome =
  | {
      status: "reply_ready";
      reply_text: string;
      entries: Tool_call_entry[];
      messages: Message_param[];
      message_id: string | null;
    }
  | {
      status: "reply_truncated";
      reply_text: string;
      entries: Tool_call_entry[];
      output_tokens?: number;
      messages: Message_param[];
      message_id: string | null;
    }
  | {
      status: "reply_empty";
      entries: Tool_call_entry[];
      content_block_types: string[];
      messages: Message_param[];
      message_id: string | null;
    }
  | {
      status: "refused";
      entries: Tool_call_entry[];
      category?: NonNullable<Refusal_stop_details["category"]>;
      explanation?: string;
      messages: Message_param[];
      message_id: string | null;
    }
  | {
      status: "context_exhausted";
      entries: Tool_call_entry[];
      messages: Message_param[];
      message_id: string | null;
    }
  | {
      status: "tool_rounds_exhausted";
      entries: Tool_call_entry[];
      round_limit: number;
      messages: Message_param[];
      message_id: string | null;
    }
  | (Request_failure_outcome & { entries: Tool_call_entry[]; messages: Message_param[]; message_id: string | null });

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
    return { ...classified, entries: [], messages, message_id: message.id };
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
    const message = await anthropic_client.beta.messages.create(request);
    log_model_response({ round: 0, message });
    record_model_usage(message, { purpose: "single_shot", ...usage_context, round: 0 });
    log_web_tool_hits(message);
    return interpret_single_shot_reply(message);
  } catch (caught_error) {
    log_model_error({ round: 0, error: caught_error });
    remove_confirmed_invalid_API_key(api_key, caught_error);
    return { ...classify_request_failure(caught_error), entries: [], messages: [], message_id: null };
  }
}

// A dispatch always returns the wire text and error flag for the tool_result block; one that also resolves to a persisted, structured record attaches it as `entry` — the wire text and the record can never disagree by construction, since the dispatch renders both from the same outcome.
export interface Text_tool_result {
  text: string;
  is_error: boolean;
}

export type Tool_result_payload = Text_tool_result | (Text_tool_result & { entry: Tool_entry_result });

export type Tool_dispatch = (tool_use: Tool_use_block) => Promise<Tool_result_payload>;

export type Message_creator = (messages: Message_param[]) => Promise<Message>;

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
  // Tracks the most recently received response's id outside the per-round `message` binding, for the fallback return after the loop (reached only if every round were a pause_turn resumption).
  let last_message_id: string | null = null;
  for (let round = 0; round < max_tool_rounds; round += 1) {
    let message: Message;
    try {
      message = await create_message(messages);
    } catch (caught_error) {
      // The request throw is caught here, inside the loop, so the entries accumulated (and already shown in chat) this turn ride the failure state instead of being lost one frame up.
      return { ...classify_request_failure(caught_error), entries, messages: [], message_id: null };
    }
    last_message_id = message.id;
    const classified = classify_model_response(message);
    // A native tool (e.g. web_search) can run long enough that Anthropic pauses the turn server-side. Resuming is a re-call with the assistant content re-appended and no new user message — the same shape the model already used to carry on.
    if (classified.status === "pause") {
      messages.push({ role: "assistant", content: message.content });
      continue;
    }
    if (classified.status === "completed") {
      messages.push({ role: "assistant", content: message.content });
      const reply_text = extract_all_text(message);
      return reply_text
        ? { status: "reply_ready", reply_text, entries, messages: own_contribution(), message_id: message.id }
        : {
            status: "reply_empty",
            entries,
            content_block_types: message.content.map((block) => block.type),
            messages: own_contribution(),
            message_id: message.id,
          };
    }
    if (classified.status === "refused") {
      messages.push({ role: "assistant", content: message.content });
      return {
        status: "refused",
        entries,
        ...(classified.category ? { category: classified.category } : {}),
        ...(classified.explanation ? { explanation: classified.explanation } : {}),
        messages: own_contribution(),
        message_id: message.id,
      };
    }
    if (classified.status === "truncated") {
      messages.push({ role: "assistant", content: message.content });
      return {
        status: "reply_truncated",
        reply_text: extract_all_text(message),
        entries,
        ...(message.usage ? { output_tokens: message.usage.output_tokens } : {}),
        messages: own_contribution(),
        message_id: message.id,
      };
    }
    if (classified.status === "context_exhausted") {
      messages.push({ role: "assistant", content: message.content });
      return { status: "context_exhausted", entries, messages: own_contribution(), message_id: message.id };
    }
    // On the last permitted round, running the requested tools would produce results the model never sees, since the turn ends here regardless — so this round is captured, not dispatched. A tool_use with no matching tool_result is otherwise rejected by the API on any later request that replays this transcript, so each one gets a synthetic error result instead; it is the only synthetic content anywhere in this design.
    if (round === max_tool_rounds - 1) {
      messages.push({ role: "assistant", content: message.content });
      const synthetic_results: Tool_result_block_param[] = message.content
        .filter((block): block is Tool_use_block => block.type === "tool_use")
        .map((block) => ({
          type: "tool_result",
          tool_use_id: block.id,
          content: "Tool round limit reached before this call could run.",
          is_error: true,
        }));
      messages.push({ role: "user", content: synthetic_results });
      return {
        status: "tool_rounds_exhausted",
        entries,
        round_limit: max_tool_rounds,
        messages: own_contribution(),
        message_id: message.id,
      };
    }
    const tool_results: Tool_result_block_param[] = [];
    // Dispatched one at a time, not in parallel: tools in a round may write the same store (the notebook), and sequential dispatch keeps those writes from racing.
    for (const block of message.content) {
      if (block.type !== "tool_use") continue;
      const result = await dispatch(block);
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
  return {
    status: "tool_rounds_exhausted",
    entries,
    round_limit: max_tool_rounds,
    messages: own_contribution(),
    message_id: last_message_id,
  };
}

export async function run_otis_tool_turn(
  api_key: string,
  request: Message_create_params,
  dispatch: Tool_dispatch,
  usage_context?: Usage_context,
): Promise<Otis_reply_outcome> {
  const anthropic_client = create_anthropic_client(api_key);
  // The request throw is caught inside drive_tool_loop (so the accumulated entries survive it); no outer catch is needed here.
  let round = 0;
  const create_and_log_message: Message_creator = async (messages) => {
    // The conversation is logged as events (prompt at turn start, replies as responses, tool results as tool calls), so the request only contributes its envelope — logged once at the opening round, and only when it changed. Later rounds add no new envelope.
    if (round === 0) {
      log_model_request({ round, request, incremental: true });
    }
    try {
      const message: Message = await anthropic_client.beta.messages.create({ ...request, messages });
      log_model_response({ round, message });
      // The diagnostics log already holds the whole response; this line is for the browser console, where the user verifies sessions.
      if (Array.isArray(message.input_transformations) && message.input_transformations.length > 0) {
        tool_turn_log.warn(
          `input_transformations — round ${round}`,
          { input_transformations: message.input_transformations },
        );
      }
      record_model_usage(message, { purpose: "tool_turn", ...usage_context, round });
      log_web_tool_hits(message);
      round += 1;
      return message;
    } catch (caught_error) {
      log_model_error({ round, error: caught_error });
      remove_confirmed_invalid_API_key(api_key, caught_error);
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

function extract_all_text(message: Message): string {
  return message.content
    .filter((block): block is Text_block => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

export function describe_request_failure(caught_error: unknown): string {
  const interpreted = interpret_connection_failure(describe_caught_error(caught_error));
  if (interpreted.status === "invalid_api_key") {
    return "Anthropic rejected the stored API key (HTTP 401). Re-check it on the configuration page.";
  }
  return interpreted.detail;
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
