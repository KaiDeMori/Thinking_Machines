import { log_speech_failure, log_speech_request } from "../diagnostics/file_log";
import { interpret_OpenAI_connection_failure, type OpenAI_connection_outcome } from "./openai_connection_outcome";
import { speech_model, speech_response_format, type Speech_voice } from "./openai_models";

export const OpenAI_API_origin = "https://api.openai.com";

/**
 * The acceptance check and nothing more: OpenAI answers the model listing with 200 on an accepted key and
 * 401 on a rejected one. Every other problem with a key, a missing permission or a blocked endpoint, surfaces
 * at the request that needs it. Plain fetch, as every call of this seam: no SDK stands between the app and OpenAI.
 */
export async function verify_OpenAI_API_key_connection(api_key: string): Promise<OpenAI_connection_outcome> {
  let response: Response;
  try {
    response = await fetch(`${OpenAI_API_origin}/v1/models`, {
      headers: { authorization: `Bearer ${api_key}` },
    });
  } catch (caught_error) {
    return interpret_OpenAI_connection_failure({
      http_status: null,
      detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
    });
  }
  if (response.ok) return { status: "connection_ok" };
  return interpret_OpenAI_connection_failure({ http_status: response.status, detail: await response.text() });
}

export interface Speech_request {
  input: string;
  voice: Speech_voice;
  instructions: string;
}

// The endpoint refuses a too-long input with this phrase in a 400 before any generation; the caller halves the piece on it and fails the reading on everything else.
const over_limit_marker = "maximum input limit";

export type Speech_outcome =
  | { status: "audio"; audio: Blob }
  | { status: "over_limit" }
  | { status: "invalid_api_key" }
  | { status: "request_failed"; detail: string };

/**
 * One speech request for one speech piece, the audio file as its answer. The parameters and the text go
 * to the diagnostics log, the audio bytes never.
 */
export async function request_speech(api_key: string, request: Speech_request): Promise<Speech_outcome> {
  const body = {
    model: speech_model,
    input: request.input,
    voice: request.voice,
    response_format: speech_response_format,
    ...(request.instructions === "" ? {} : { instructions: request.instructions }),
  };
  log_speech_request({ model: speech_model, voice: request.voice, input: request.input, instructions: request.instructions });
  let response: Response;
  try {
    response = await fetch(`${OpenAI_API_origin}/v1/audio/speech`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${api_key}` },
      body: JSON.stringify(body),
    });
  } catch (caught_error) {
    const detail = caught_error instanceof Error ? caught_error.message : String(caught_error);
    log_speech_failure({ http_status: null, detail });
    return { status: "request_failed", detail: `The request did not reach OpenAI — no HTTP status came back. ${detail}` };
  }
  if (response.ok) return { status: "audio", audio: await response.blob() };
  const detail = await response.text();
  if (response.status === 400 && detail.includes(over_limit_marker)) return { status: "over_limit" };
  log_speech_failure({ http_status: response.status, detail });
  if (response.status === 401) return { status: "invalid_api_key" };
  return { status: "request_failed", detail: `HTTP ${response.status} — ${detail}` };
}
