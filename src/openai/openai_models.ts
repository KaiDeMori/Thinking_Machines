/**
 * Hand-edited constants of the speech provider, decided by listening: the speech model pinned to one
 * snapshot, the voices the model offers, and the voice an install starts with. No catalog is fetched.
 */
export const speech_model = "gpt-4o-mini-tts-2025-12-15";

export const speech_voices = [
  "alloy",
  "ash",
  "ballad",
  "coral",
  "echo",
  "sage",
  "shimmer",
  "verse",
  "marin",
  "cedar",
] as const;
export type Speech_voice = (typeof speech_voices)[number];

export const default_speech_voice: Speech_voice = "marin";

export function resolve_speech_voice(stored: string): Speech_voice | undefined {
  return speech_voices.find((voice) => voice === stored);
}
