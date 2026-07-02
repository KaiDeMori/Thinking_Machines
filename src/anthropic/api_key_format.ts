// `api03` in the prefix is Anthropic's key-format version; bump this pattern if Anthropic ever
// issues a new one (a new `apiNN`).
const anthropic_api_key_pattern = /^sk-ant-api03-[A-Za-z0-9_-]{95}$/;

export function is_well_formed_anthropic_api_key(candidate: string): boolean {
  return anthropic_api_key_pattern.test(candidate.trim());
}
