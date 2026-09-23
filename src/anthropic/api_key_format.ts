export const anthropic_API_key_prefix = "sk-ant-";
export const anthropic_API_key_length = 108;

// "T3BlbkFJ" is "OpenAI" in base64; secret scanners recognise an OpenAI API key by it.
const OpenAI_API_key_prefixes = ["sk-proj-", "sk-svcacct-", "sk-admin-"];
const OpenAI_API_key_marker = "T3BlbkFJ";

export type API_key_check =
  | "empty"
  | "leading_part_of_prefix"
  | "OpenAI_API_key"
  | "not_Anthropic_API_key"
  | "wrong_length"
  | "well_formed";

// The checks name only what copying the key again can fix: an API key of another provider, a value that is no Anthropic API key, or a missing or surplus character. Anthropic's answer to Test decides everything else, so no check names a kind of Anthropic API key.
export function check_API_key_input(content: string): API_key_check {
  const trimmed = content.trim();
  if (trimmed === "") return "empty";
  if (anthropic_API_key_prefix.startsWith(trimmed)) return "leading_part_of_prefix";
  if (!trimmed.startsWith(anthropic_API_key_prefix)) {
    return is_OpenAI_API_key(trimmed) ? "OpenAI_API_key" : "not_Anthropic_API_key";
  }
  if (trimmed.length !== anthropic_API_key_length) return "wrong_length";
  return "well_formed";
}

export function is_well_formed_anthropic_api_key(candidate: string): boolean {
  return check_API_key_input(candidate) === "well_formed";
}

function is_OpenAI_API_key(trimmed: string): boolean {
  return (
    OpenAI_API_key_prefixes.some((prefix) => trimmed.startsWith(prefix)) || trimmed.includes(OpenAI_API_key_marker)
  );
}
