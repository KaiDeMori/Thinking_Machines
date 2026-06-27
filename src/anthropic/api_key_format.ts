// The shape of a current Anthropic API key, pinned to the key format exactly: the version-tagged
// prefix `sk-ant-api03-` (13 characters) followed by exactly 95 characters of base64url random data
// (A–Z, a–z, 0–9, `-`, `_`; no `=` padding) — 108 characters in total. Used to catch copy-paste
// accidents (truncation, stray text, the wrong string) before a network round-trip is spent on the
// real connection test. The prefix is self-describing: `sk` secret key, `ant` Anthropic, `api03`
// the key-format version. The length is pinned to the spec, not a tolerant band, so truncation by
// even one character is caught precisely. If Anthropic bumps the key-format version (a new `apiNN`),
// update this here — that is intentional and expected (see planning/model_providers.md).
const anthropic_api_key_pattern = /^sk-ant-api03-[A-Za-z0-9_-]{95}$/;

// Whether the candidate looks like a well-formed Anthropic key. Surrounding whitespace is tolerated
// (a common paste artefact) by trimming first — this cleans the paste, it does not relax the key
// format; whitespace inside the key still fails, since it is not part of the base64url alphabet.
export function is_well_formed_anthropic_api_key(candidate: string): boolean {
  return anthropic_api_key_pattern.test(candidate.trim());
}
