# Model provider — Anthropic

How Otis talks to a model, and how the user configures that.

## Plan of record  [decided]

Otis is built directly on the Anthropic **Messages API**, used the way it's designed.

**Why Anthropic:** fetch and fact-checking are the crucial, non-negotiable parts of this app, and Anthropic does them natively — server-side `web_search` + `web_fetch` + citations. Building straight on those keeps the whole thing simple.

## Models  [decided]

- **`claude-opus-4-8`** — the "real deal" Otis. **1M context** (our 1BFC default), strongest reasoning, native web tools + citations.
- **`claude-haiku-4-5`** — used for **testing** (cheap, fast; 200K context).

The set of addressable models is the **verbatim Models API response** (`GET /v1/models`),
stored as `src/anthropic/anthropic_models.json` and re-exported from
`src/anthropic/anthropic_models.ts` — no hand-maintained mirror to drift. Refresh it by
running the dev-console helper `list_anthropic_models()` (dev only) and replacing the JSON.
The app config is just a model id (`otis_primary_model_id` / `otis_testing_model_id`) that
points into that catalog. Note the endpoint carries context windows and capabilities but
**not pricing**.

## Native server-side tools  [decided]

Enabled per request, executed on Anthropic's side — we don't build or host them:

- **`web_search`** — model decides when to search; returns **citations**; supports `allowed_domains` / `blocked_domains`.
- **`web_fetch`** — fetches the content of a **specific URL**. This is what makes bring-your-own-URL work natively (see [documents.md](documents.md)).
- (Later: `code_execution`, etc. — when a feature needs them.)

Our own *custom* tools (e.g. the SFX toolkit) follow the code-first pattern below.

## Factual correctness  [decided]

Factual correctness is paramount, and only honesty outranks it. Otis must **check references and confirm facts are actually true** (also why find-the-error uses independent checkers — see [interaction_loop.md](interaction_loop.md)). Reference fetching/verification is delegated to Anthropic's server-side `web_search` / `web_fetch`, with **citations** as first-class output. The page stays a static client; the model does the fetching.

## Structured outputs & custom tools  [decided]

- **Structured outputs:** use `output_config.format` (JSON schema) / strict tool use / the SDK's `messages.parse()`. Both Opus 4.8 and Haiku 4.5 support it.
- **Custom tools** (the ones we write — SFX, etc.) are **defined by code, derived for prompts**: the real method signature + comments are the single source of truth; prompt instructions and JSON schema are derived from that code so they can't drift.
- **Caveat:** **citations and structured outputs are mutually exclusive** (combining them returns a 400). So a find-the-error *verification* call (structured output) and a *fact-gathering* call (citations) must be **separate calls**. *(This specific claim is re-checked against the live API in M6 — see the roadmap.)*

> **[verified 2026-07-01]:** structured output (`output_config.format`, JSON schema) and the custom `notebook_*` tool round-trip (plain-language string result + the tool-result `is_error` flag, teaching errors included) both work **browser-direct on `claude-haiku-4-5`**, with `strict: true` tool schemas usable. Structured-output schema limits confirmed: `additionalProperties: false` required, `enum`/arrays/nested objects fine, `minLength`/`maxLength`/`minItems` rejected. Spike + full write-up: `../anthropic_experiments/notebook_and_structured_output/` (README → Findings).

**M4 build decisions**  [decided]: the `Who I'm thinking with` **seed call** ships as a structured-output call returning a **single markdown field**, persisted verbatim as the notebook reserved page — the same shape Otis later rewrites whole via `notebook_write_page`, so there is no separate render path. The `notebook_*` tools run through a **hand-rolled, tool-agnostic tool loop** (create → run handlers → `tool_result` string + `is_error` → re-call until `end_turn`), **not** the SDK's beta `toolRunner`/Zod — keeping the thin Anthropic-native seam and full control of the teaching-error strings. `strict: true` on the tool schemas. **No streaming** on the deferred-reveal Topic turn: the reply is deliberately hidden behind the wait + "Show me" gate, so the loop's round-trips run *inside* the thinking-time beat and only the final text is stored and revealed.

## Uploads & documents  [decided]

Use the **Files API** (upload once, reference by `file_id` across turns) plus native document blocks. Claude reads **PDFs, images, and notebooks directly** (vision built in), which handles most of the old PDF problem without us building a converter. See [documents.md](documents.md).

## Context window  [decided]

Opus 4.8's **1M context** is the 1BFC default (see [data_and_storage.md](data_and_storage.md)). When a conversation eventually needs trimming, Anthropic's **server-side compaction** (beta) does it natively.

## SDK & static-client access  [leaning]

Use the **official Anthropic SDK** (`@anthropic-ai/sdk`, TypeScript — matches our [technology.md](technology.md) stack). A thin internal seam around the call is fine for testability, but it is Anthropic-native, **not** a provider-abstraction layer.

> **[verified 2026-06-21]:** a static browser page **can** call the Anthropic Messages API directly. The request must carry the `anthropic-dangerous-direct-browser-access: true` header (the official SDK sets it via `dangerouslyAllowBrowser: true`); with it we got HTTP 200 from `claude-haiku-4-5`, without it the browser blocks the request at CORS (a `TypeError` with no HTTP status). The static-client architecture holds. Spike + full write-up: `../anthropic_experiments/browser_direct_call/` (README → Findings).

## API keys & config  [decided]

- Cost is controlled by **provider-side budgets** (a silent hard wall), never an in-app meter — see [philosophy.md](philosophy.md). If one conversation can blow a budget, that is not something the app should be solving.
- The **technical config page** (per-install) collects the **Anthropic API key** and any technical config. It is required before anything can start, and is reachable any time via the config button. Purely technical — it does **not** explain the idea (that belongs to per-user onboarding) and is separate from the user's name. See [application_pages_and_navigation.md](application_pages_and_navigation.md) and [data_and_storage.md](data_and_storage.md).
- Provide a **test-connection** feature that confirms the key is valid and working before the conversation can begin.
