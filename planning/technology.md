# Technology

## The static-client constraint  [decided]

The hosted page runs on a plain webserver with **no server-side technology** and must open in any common browser. Minimise bloat; **no complex frameworks.** Some libraries are fine where they earn their place (the official Anthropic SDK, a zip library).

Consequences worth remembering:

- The browser never fetches arbitrary origins itself (CORS) — it doesn't need to. Fetching, web search, and reference-checking are delegated to Anthropic's **server-side tools** (`web_fetch` / `web_search`). See [model_providers.md](model_providers.md) and [documents.md](documents.md).
- Calling the Anthropic API directly from the page requires browser-origin access to be permitted — **verify Anthropic's browser-direct-access mechanism early** (it's load-bearing for a static client). See [model_providers.md](model_providers.md).
- Storage is browser-only: localStorage + IndexedDB. See [data_and_storage.md](data_and_storage.md).
- The Anthropic API key lives in the browser; this is accepted (bring-your-own-key, family/personal use; cost capped by provider-side budgets).

## Build: Vite + TypeScript  [decided]

- **TypeScript**, because real types are worth a small build step.
- **Vite** as the bundler/dev server. The dev server + HMR is the thing we feel every day, and Vite handles TS, multi-page, and our libraries with roughly one config file. (esbuild-alone was the more ascetic alternative; Vite uses esbuild under the hood and removes more daily friction. This isn't a framework SPA — Vite stays "simple".)

## Multi-language  [decided]

- **en-us** is default; **de-de** is the first extra language.
- Translate the **interface / static text only.** The **dynamic** text (the conversation) stays in whatever language the user converses in — sidestepping translation of generated content.
- A **prominent language selector** on the main page feeds the model a **`language_hint`** — a *soft* preference, never a hard rule. It nudges the default reply language but must allow **mixed-mode**: if the user is exploring a foreign language or culture, replying in or switching between languages is welcome.
- **All language-dependent strings live in one file**, each with a brief **context note** explaining where/how it's used, so translators (and future languages) have what they need without digging through code.

## Naming conventions  [decided]

Per the project standard (also summarised in [AGENTS.md](AGENTS.md)):

- `loose_snake_case` for variables, properties, methods, and non-class filenames (web docs/resources).
- `Loose_snake_head_case` for class names and files containing classes.
- Keep standard abbreviations normally cased (`DB`, `SQL`, `JSON`, `UI`, `API`); prefer full English words otherwise.
- Built-in/library names are exempt. Never start or end a name with an underscore. Treat filenames as case-sensitive even on Windows.

### Explicitness over brevity

`loose_snake_case` also means being **explicit** — we do not artificially shorten names. Always prefer the longer, semantically stronger version over the shorter, weaker one. This matters most in **code** (methods, variables), and applies to filenames too.

- A single word is **almost always disqualified** as a name, because one word rarely qualifies the thing well enough.
- A good name (file, method, variable) usually has **three or more words**.
- This is a strong preference, **not a hard rule** — genuine exceptions exist (and the existing short planning filenames in this folder are grandfathered in).

