import { anthropic_API_key_prefix } from "../anthropic/api_key_format";

export const OpenAI_API_key_prefix = "sk-";

export type OpenAI_API_key_check =
  | "empty"
  | "leading_part_of_prefix"
  | "Anthropic_API_key"
  | "not_OpenAI_API_key"
  | "well_formed";

// The checks name only what copying the key again can fix: the other provider's key, or a value that is no OpenAI API key. OpenAI's answer to Test decides everything else, so no check names a kind of OpenAI API key or a length. An Anthropic API key starts with the OpenAI prefix as well, so it is told apart first.
export function check_OpenAI_API_key_input(content: string): OpenAI_API_key_check {
  const trimmed = content.trim();
  if (trimmed === "") return "empty";
  if (trimmed.startsWith(anthropic_API_key_prefix)) return "Anthropic_API_key";
  if (OpenAI_API_key_prefix.startsWith(trimmed)) return "leading_part_of_prefix";
  if (!trimmed.startsWith(OpenAI_API_key_prefix)) return "not_OpenAI_API_key";
  return "well_formed";
}

export function is_well_formed_OpenAI_API_key(candidate: string): boolean {
  return check_OpenAI_API_key_input(candidate) === "well_formed";
}
