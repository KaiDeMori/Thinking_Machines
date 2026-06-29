# Technology

## The static-client constraint  [decided]

The hosted page runs on a plain webserver with **no server-side technology** and must open in any common browser. Minimise bloat; **no complex frameworks.** Some libraries are fine where they earn their place (the official Anthropic SDK, a zip library).

Consequences worth remembering:

- The browser never fetches arbitrary origins itself (CORS) — it doesn't need to. Fetching, web search, and reference-checking are delegated to Anthropic's **server-side tools** (`web_fetch` / `web_search`). See [model_providers.md](model_providers.md) and [documents.md](documents.md).
- Calling the Anthropic API directly from the page **works — verified 2026-06-21**. The request must send the `anthropic-dangerous-direct-browser-access: true` header (the SDK's `dangerouslyAllowBrowser: true`); without it the browser blocks it at CORS. This was the load-bearing risk for the static client, and it clears. Spike: `../anthropic_experiments/browser_direct_call/`. See [model_providers.md](model_providers.md).
- Storage is browser-only: localStorage + IndexedDB. See [data_and_storage.md](data_and_storage.md).
- The Anthropic API key lives in the browser; this is accepted (bring-your-own-key, family/personal use; cost capped by provider-side budgets).

## Build: Vite + TypeScript  [decided]

- **TypeScript**, because real types are worth a small build step.
- **Vite** as the bundler/dev server. The dev server + HMR is the thing we feel every day, and it handles TS, multi-page, and our libraries with roughly one config file — simple, not a framework SPA.

## Running it locally  [decided]

- `npm run dev` is the everyday dev server (HMR); `npm run build` typechecks (`tsc`) and bundles; `npm test` runs the Vitest layer.
- `npm run launch` is a one-command convenience (also the VS Code default build task): build → restart the dev server on a fixed port → open a **dedicated, not-installed Chrome** with its own profile folder (`chrome_user_profile/`, gitignored). Chrome path / profile / port are overridable via env vars. Script: `scripts/build_and_launch.sh`; the matching debugger config lives in `.vscode/launch.json`.
- Dev-only browser helpers are installed on `window` behind `import.meta.env.DEV` (e.g. `list_anthropic_models()` — see [model_providers.md](model_providers.md)); they never ship in a build.

## Multi-language  [decided]

- **English** is the default; **German** is the second locale. Locale ids are the spelled-out `english`/`deutsch`; a standard BCP-47 tag (`english → "en"`, `deutsch → "de"`) is derived wherever `Intl`/`lang` needs one.
- Translate the **interface / static text only.** The **dynamic** text (the conversation) stays in whatever language the user converses in — sidestepping translation of generated content.
- The **language selector** lives on the **Appearance page** (Configuration → Appearance), placed first; it sets the user's locale and feeds the model a **`language_hint`** — a *soft* preference, never a hard rule. It nudges the default reply language but must allow **mixed-mode**: if the user is exploring a foreign language or culture, replying in or switching between languages is welcome.
- **All language-dependent strings live in one file**, each with a brief **context note** explaining where/how it's used, so translators (and future languages) have what they need without digging through code.

The implementation architecture for all of the above — the roll-our-own typed catalog, the `language_hint` derivation, and the build steps — lives in [internationalisation.md](internationalisation.md).

## Markdown rendering  [decided]

**markdown-it** renders LLM reply text to HTML in the transcript.

- `typographer: true` — smart quotes, em-dashes, and other typographic niceties; fits the calm, well-composed feel.
- `linkify: true` — bare URLs in replies become clickable.
- HTML passthrough disabled (default) — LLM output doesn't need it, and disabling it is the safer default.
- The markdown-it plugin ecosystem (syntax highlighting, custom containers, etc.) is the main reason for choosing it over smaller alternatives; those plugins are added as needed, not upfront.

Only Otis's replies are rendered as markdown. The user's own prompt is inserted as a text node — no markdown processing for user input.

## Theming  [decided]

UI themes and Otis's visual representations switch via CSS — a `data-theme` attribute on the root element plus scoped custom properties. M3 built it **hand-rolled** (the palettes live in `src/styles/theme_tokens.css`, applied live by `theme_application.ts`); no library was needed. The built themes are **light / dark / pastel**; further themes (ancient, plus minimal black-on-white / white-on-black) are queued in `M3_TBD.md`.

## Fonts & asset preloading  [decided]

Self-hosted fonts live verbatim under `public/fonts/` (with their licences) and are registered at startup as **base-aware `@font-face`** rules — built from `import.meta.env.BASE_URL`, since a CSS `url()` can't read the deploy base (`src/fonts/bundled_fonts.ts`). They carry `font-display: swap`, so each woff2 is **lazy** by default: it downloads only when text first renders in that family — most visibly on the appearance step, where every option's label paints in its own font.

To avoid that first-render flash, **first startup runs a brief preload screen** between the technical config page and onboarding (`src/preload/asset_preloading.ts`): it warms the whole bundled set via `document.fonts.load(...)` before the language step. It runs **after** the connection test, on its own screen, so each waiting message stays honest — the "testing connection" text never silently covers the font download. The chosen visual representation's scene images warm the same way, on pick, via `new Image()` (`src/visual_representation/visual_representation_scene_image.ts`). There is **no service worker**: warming just fills the ordinary HTTP disk cache, so a warmed asset is a cache hit when the real `<img>` / `@font-face` later requests the identical (unhashed, stable) URL. Best-effort throughout — a missing FontFaceSet (jsdom) or a slow load simply proceeds and the normal lazy loading takes over.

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
- This is a strong preference, **not a hard rule** — genuine exceptions exist.

