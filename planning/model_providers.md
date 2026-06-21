# Model provider — Anthropic

How Soki talks to a model, and how the user configures that.

## Plan of record  [decided]

**Anthropic only.** A hard pivot: we build directly on the Anthropic **Messages API** and use it the way it's designed — no multi-provider abstraction, no OpenAI adapter, no local-LLM support, no compatibility shims.

**Why:** fetch and fact-checking are the crucial, non-negotiable parts of this app, and Anthropic does them natively (server-side `web_search` + `web_fetch` + citations) where others need workarounds. The field moves too fast to design a reliable cross-provider abstraction now, and a compatibility layer carries a real risk the app never works well. Build on the system that already works; revisit other providers only if there's ever a concrete reason.

This deletes a lot of previously-planned complexity: the OpenAI/Responses adapter, the "OpenAI-compatible covers local too" surface, the structured-output text-parsing fallback, and the `URL_reader_service` URL-fetch workaround are all **gone**.

## Models  [decided]

- **`claude-opus-4-8`** — the "real deal" Soki. **1M context** (our 1BFC default), strongest reasoning, native web tools + citations.
- **`claude-haiku-4-5`** — used for **testing** (cheap, fast; 200K context).

(`claude-fable-5` is the most capable model in Anthropic's catalog but isn't our default; switching is a one-line model-string change if it ever matters.)

## Native server-side tools  [decided]

Enabled per request, executed on Anthropic's side — we don't build or host them:

- **`web_search`** — model decides when to search; returns **citations**; supports `allowed_domains` / `blocked_domains`.
- **`web_fetch`** — fetches the content of a **specific URL**. This is what makes bring-your-own-URL work natively (see [documents.md](documents.md)).
- (Later: `code_execution`, etc. — when a feature needs them.)

These replace any custom "fetch" tool. Our own *custom* tools (e.g. the SFX toolkit) still follow the code-first pattern below.

## Factual correctness  [decided]

Factual correctness is paramount, and only honesty outranks it. Soki must **check references and confirm facts are actually true** (also why find-the-error uses independent checkers — see [interaction_loop.md](interaction_loop.md)). Reference fetching/verification is delegated to Anthropic's server-side `web_search` / `web_fetch`, with **citations** as first-class output. The page stays a static client; the model does the fetching.

## Structured outputs & custom tools  [decided]

- **Structured outputs:** use `output_config.format` (JSON schema) / strict tool use / the SDK's `messages.parse()`. Both Opus 4.8 and Haiku 4.5 support it, so **no text-parsing fallback is needed**.
- **Custom tools** (the ones we write — SFX, etc.) are **defined by code, derived for prompts**: the real method signature + comments are the single source of truth; prompt instructions and JSON schema are derived from that code so they can't drift.
- **Caveat:** **citations and structured outputs are mutually exclusive** (combining them returns a 400). So a find-the-error *verification* call (structured output) and a *fact-gathering* call (citations) must be **separate calls**.

## Uploads & documents  [decided]

Use the **Files API** (upload once, reference by `file_id` across turns) plus native document blocks. Claude reads **PDFs, images, and notebooks directly** (vision built in), which handles most of the old PDF problem without us building a converter. See [documents.md](documents.md).

## Context window  [decided]

Opus 4.8's **1M context** is the 1BFC default (see [data_and_storage.md](data_and_storage.md)). When a conversation eventually needs trimming, Anthropic's **server-side compaction** (beta) does it natively — we don't build our own rolling-context machinery unless we have to.

## SDK & static-client access  [leaning]

Use the **official Anthropic SDK** (`@anthropic-ai/sdk`, TypeScript — matches our [technology.md](technology.md) stack). A thin internal seam around the call is fine for testability, but it is Anthropic-native, **not** a provider-abstraction layer.

> **[open] — verify before committing:** calling Anthropic directly from a static browser page needs browser-origin access to be permitted (Anthropic has a browser-direct-access mechanism). Confirm it works from our static client early, since the whole app depends on it.

## API keys & config  [decided]

- Cost is controlled by **provider-side budgets** (a silent hard wall), never an in-app meter — see [philosophy.md](philosophy.md). If one conversation can blow a budget, that is not something the app should be solving.
- The **technical config page** (per-install) collects the **Anthropic API key** and any technical config. It is required before anything can start, and is reachable any time via the config button. Purely technical — it does **not** explain the idea (that belongs to per-user onboarding) and is separate from the nickname. See [application_pages_and_navigation.md](application_pages_and_navigation.md) and [data_and_storage.md](data_and_storage.md).
- Provide a **test-connection** feature that confirms the key is valid and working before the conversation can begin.
