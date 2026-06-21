# Model providers & the abstraction

How Soki talks to a model, and how the user configures that.

## Plan of record  [decided]

- **Start with the OpenAI API.** Keep **Anthropic** close (next adapter). Put **local LLM** support in the "later, once we know what we're doing" category.
- Good news for the abstraction: nearly every local runtime (Ollama, LM Studio, llama.cpp `llama-server`, vLLM, LocalAI, Jan, KoboldCpp, GPT4All) already speaks the OpenAI Chat Completions format. So the eventual surface is really **two** adapters — "OpenAI-compatible" (covers OpenAI + local) and "Anthropic" — not three.
- Local-model users are themselves developers and run the whole thing locally (e.g. from Apache), so the no-server-side constraint that binds the hosted site does **not** bind them. We will ship **manuals** for local users on how to add a fetch tool to their model rather than building it into the hosted app.

## Our own wrapper  [decided, with discipline]

Put **our own thin wrapper** around the provider call. Two disciplines:

- **Wrap at our domain, not the vendor's.** The seam is described in terms of what the app needs (e.g. `converse(...)`, `ask_structured(schema)`, `verify(claim)`), using our own message/role/result types. Whether that's `response_format`, tool-use, or a future standard is an **adapter detail** behind the contract.
- **Thin, shaped by the first real feature.** Resist designing the grand future abstraction now — we'd guess wrong. The *second* provider (Anthropic) is what will reveal the correct seam. A single OpenAI adapter behind a domain interface is enough until then. (We expect a better industry abstraction to emerge — MCP was an early, rough step; better mechanics will come. Our wrapper is what lets us swap to it cheaply.)

## Structured outputs  [decided]

- Start with the **`response_format` / JSON-schema** approach. It converts cleanly to tool-use later.
- The contract is always *"return JSON matching this schema"*; each adapter picks its best mechanism.
- **Caveat:** reliability and streaming behaviour differ between mechanisms and across local models. Design prompts so structured output is a **nice-to-have with a text-parsing fallback**, never a hard dependency — otherwise weaker models break features.

## Factual correctness  [decided]

Factual correctness is paramount, and only honesty outranks it. Soki must **check references and confirm facts are actually true** (this is also why find-the-error uses independent checkers — see [interaction_loop.md](interaction_loop.md)). Reference fetching/verification is delegated to the **provider's server-side web/fetch tools**, keeping our page a static client. See [documents.md](documents.md).

## Tools  [decided]

Tools are exposed to the model via tool-use, are **model-dependent**, and are passed **alongside** the prompt (not as prose — see [prompt_composition.md](prompt_composition.md)). We target the **OpenAI API interpretation** first.

- **Defined by code, derived for prompts.** A tool's real method signature + comments are the single source of truth; its prompt instructions and JSON schema are **derived from that code**, never hand-maintained in parallel, so they can't drift. (Same principle as structured outputs above.)
- **First tool: `fetch_from_web`** — the perfect first candidate; it backs reference-checking and URL ingestion (see *Factual correctness* above and [documents.md](documents.md)).
- **One interface, two backings.** On the hosted static client, `fetch_from_web` is backed by the provider's server-side web/fetch capability (the browser can't fetch arbitrary origins — CORS, see [technology.md](technology.md)). Local-model users (not CORS-bound) can back the same signature with their own fetch.
- Later tools (SFX toolkit, image generation, PDF→markdown) follow the same code-first pattern — see [future_ideas.md](future_ideas.md).

## API keys & config  [decided]

- Cost is controlled by **provider-side budgets** (a silent hard wall), never an in-app meter — see [philosophy.md](philosophy.md). If one conversation can blow a budget, that is not something the app should be solving.
- The **technical config page** (per-install) collects **API keys and technical config** (endpoints, for local models). It is required before anything can start, and is reachable any time via the config button. This is purely technical — it does **not** explain the idea (that belongs to per-user onboarding) and is separate from the nickname. See [application_pages_and_navigation.md](application_pages_and_navigation.md) and [data_and_storage.md](data_and_storage.md).
- Provide a **test-connection** feature that confirms keys/endpoints are valid and working before the conversation can begin.
