// The shape of a current Anthropic API key: the version-tagged prefix `sk-ant-api03-` followed by
// base64url random data (A–Z, a–z, 0–9, `-` and `_`). This is a first-pass guard used to catch
// copy-paste accidents — truncation, stray surrounding text, the wrong string entirely — before a
// network round-trip is spent on the real connection test. The length band is deliberately generous
// around the canonical ~95-character body so a valid key is never wrongly rejected, while gross
// mistakes still fail. The prefix is self-describing: `sk` secret key, `ant` Anthropic, `api03` the
// key-format version. If Anthropic changes the format, update this here — that is intentional and
// expected (see planning/model_providers.md).
const anthropic_api_key_pattern = /^sk-ant-api03-[A-Za-z0-9_-]{80,160}$/;

// Whether the candidate looks like a well-formed Anthropic key. Surrounding whitespace is tolerated
// (a common paste artefact) by trimming first; whitespace inside the key still fails, since it is
// not part of the base64url alphabet — which is exactly the accident we want to catch.
export function is_well_formed_anthropic_api_key(candidate: string): boolean {
  return anthropic_api_key_pattern.test(candidate.trim());
}
