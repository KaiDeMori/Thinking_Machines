import voice_tone_prompt from "../../otis/read_aloud/voice_tone_prompt.md?raw";
import type { Speech_outcome, Speech_request } from "../openai/openai_client_seam";
import { speech_audio_type } from "../openai/openai_models";
import type { Speech_voice } from "../openai/openai_models";
import { halve_piece } from "./speech_pieces";

export type Reading_audio_outcome = { status: "ready"; audio: Blob } | { status: "failed"; detail: string };

type Pieces_outcome = { pieces: Blob[] } | { failed: string };

/**
 * The stitched audio of one reading. The whole spoken text goes out as one speech request; a piece the
 * endpoint refuses for its length is halved and both halves are requested in parallel, each halved again on
 * refusal, so a reply gets the fewest seams the endpoint allows. Any other refusal fails the reading. The
 * pieces' responses are concatenated in reading order into one file, complete before the player appears.
 */
export async function request_reading_audio(parts: {
  spoken_text: string;
  voice: Speech_voice;
  request_speech: (request: Speech_request) => Promise<Speech_outcome>;
}): Promise<Reading_audio_outcome> {
  const outcome = await pieces_of(parts.spoken_text, parts);
  if ("failed" in outcome) return { status: "failed", detail: outcome.failed };
  return { status: "ready", audio: new Blob(outcome.pieces, { type: speech_audio_type }) };
}

async function pieces_of(
  piece: string,
  parts: { voice: Speech_voice; request_speech: (request: Speech_request) => Promise<Speech_outcome> },
): Promise<Pieces_outcome> {
  const outcome = await parts.request_speech({ input: piece, voice: parts.voice, instructions: voice_tone_prompt.trim() });
  if (outcome.status === "audio") return { pieces: [outcome.audio] };
  if (outcome.status === "invalid_api_key") return { failed: "OpenAI rejected the API key." };
  if (outcome.status === "request_failed") return { failed: outcome.detail };
  const halves = halve_piece(piece);
  if (halves === null) return { failed: "A piece over the endpoint's limit has no boundary to cut it at." };
  const [first, second] = await Promise.all(halves.map((half) => pieces_of(half, parts)));
  if ("failed" in first) return first;
  if ("failed" in second) return second;
  return { pieces: [...first.pieces, ...second.pieces] };
}
