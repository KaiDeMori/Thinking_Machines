# Future ideas

Not for V1 — parked here so they shape the architecture without blocking it.

## Voice input/output

Kids are a primary audience, and this must not become "a 10-finger typing course." Most kids read fine but get stuck on the (ancient) keyboard. So:

- Add a **voice input mode** using a dedicated speech-to-text model; feed the transcribed text to Soki.
- **Tell Soki the input is auto-transcribed voice**, so it knows what's going on (and forgives transcription artefacts).

## Image generation

- Optionally give Soki a way to **create images** with `gpt-image-2` — one of the first models that reliably does infographics, posters, overviews, and handles text well.
- We already have a working, tested app using `gpt-image-2`, so this won't start from scratch.
- Note: Anthropic has no image generation, so this would be an **isolated image-API call** (a Soki tool), deliberately kept *outside* the Anthropic conversation core — not a reopening of multi-provider support for the main model (see [model_providers.md](model_providers.md)).

## SFX toolkit

- A predefined set of **special effects** (fireworks, dancing letters, dissolving screen, …), exposed to Soki as **tools** with descriptions of what each looks like and when to use it.
- Note: keep this consistent with the calm/anti-stimulation philosophy (see [philosophy.md](philosophy.md)) — effects should punctuate, not pester.

## PDF tooling

Deeper PDF handling (PDF → markdown conversion as a Soki tool, rendered-image fallback for vision models). Tracked in [documents.md](documents.md).
