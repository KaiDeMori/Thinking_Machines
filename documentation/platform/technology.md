# Technology

Build stack, the static-client constraint, and the cross-cutting front-end concerns (markdown, theming, fonts, testing, naming).

## Static-client constraint

The app is a plain static site: no server-side code, opens in any common browser. Consequences:

- The browser never fetches arbitrary origins itself (CORS). Fetching and web search are delegated to Anthropic's server-side tools. Calling the Anthropic API directly from the page works because the SDK sends the `anthropic-dangerous-direct-browser-access` header (`dangerouslyAllowBrowser: true`).
- The Anthropic API key lives in the browser (bring-your-own-key, personal/family use).
- Storage is browser-only: localStorage plus IndexedDB.
- Delivering an update is the build's job, not a runtime mechanism's. Vite emits every asset the app fetches with a content hash in its filename, so a redeployed file arrives under a new URL and no browser can serve the previous one from its cache — which is why the app carries no version number, no cache manifest, and no update prompt. `index.html` is the one exception, its URL being fixed: the hosting layer must serve it with `Cache-Control: no-cache` so the browser revalidates it and picks up the new asset URLs. Everything beside it can be cached indefinitely.

## Build stack

Vite plus TypeScript (strict), Vitest for tests. Runtime dependencies are the Anthropic SDK (`@anthropic-ai/sdk`), `markdown-it`, `@mdit/plugin-tex`, `katex`, `dompurify`, and `fflate` (the backup archive). Dev dependencies include `sharp` and `@napi-rs/ttf2woff2` (asset and font conversion) and `jsdom` (test DOM).

`vite.config.ts` sets `base: "./"` and the `@src` → `src` alias, and configures Vitest (`jsdom`, globals, `tests/**/*.test.ts`). `tsconfig.json` is strict, ES2022, bundler resolution, `noUnusedLocals`/`noUnusedParameters`/`noFallthroughCasesInSwitch`, `resolveJsonModule`.

Scripts (`package.json`):

- `dev` — Vite dev server with HMR.
- `build` — `tsc && vite build` (typecheck then bundle).
- `test` — `vitest run`.
- `launch` — `scripts/build_and_launch.sh`: build, restart the dev server on a fixed port, open a dedicated not-installed Chrome with its own gitignored profile folder. Chrome path, profile, and port are env-overridable.
- `predev` / `prebuild` — `scripts/convert_png_sources_to_avif.mjs` regenerates the AVIF assets under `generated/`.

Dev and diagnostic browser helpers are unified under one `window.otis` namespace (`src/dev/otis_console.ts`): `otis.logging.on()` / `.off()` / `.status()` gates the diagnostic log stream (`src/diagnostics/otis_log.ts`); `otis.tabula_rasa()`, `otis.dump_notebook()`, and `otis.dump_meetings()` are installed unconditionally (from `src/dev/`); `otis.list_anthropic_models()` is installed behind `import.meta.env.DEV`.

## Diagnostics log

`src/diagnostics/file_log.ts` records the turn path as events: the turn start with its prompt, each model request envelope when it changed, each response, each tool call, the turn outcome, the onboarding steps, thinking-visual notices (a world reporting that it cannot render, such as the WebGL world without a context), and uncaught errors (`window` `error` / `unhandledrejection`, installed by `src/diagnostics/uncaught_error_logging.ts`). Each entry is one formatted markdown block. The abbreviated format replaces the system prompt with its line count and replaces tool descriptions, thinking signatures, and encrypted payloads with markers, so the log never carries the persona prose.

Two transports carry the same entries, each behind its own flag in `file_log.ts`:

- File transport (`file_logging_enabled`, dev server only): POSTs each entry to the Vite plugin receiver (`src/dev/file_log_dev_plugin.ts`), which appends it to `logs/<key>.log.md` — one file per conversation, plus `onboarding` and `meet_otis`.
- Browser transport (`browser_logging_enabled`, every build including the hosted one): appends each entry to the `thinking_machines_log` IndexedDB database (`src/diagnostics/browser_log_store.ts`), capped at a fixed entry count with the oldest deleted first, so the log survives a reload and a crash mid-turn. Writes are queued in call order and a failed write is dropped silently.

Both transports are off under the test runner.

The export: Configuration → Diagnostics log, or `Ctrl+Shift+F` on any page, opens a fullscreen overlay (`src/diagnostics/log_export_overlay.ts`) showing the stored entries in a text area with a copy-to-clipboard button and a save-to-file button; a `# <key>` heading marks every change of log key. The overlay mounts on the body, not the app root, so it opens even when a page failed to render; `Escape` closes it. A tester pastes the copied text into a message or attaches the saved file. Copying uses the clipboard API and falls back to selecting the text and issuing the copy command, which also works over plain HTTP. Saving hands the text to the browser as an ordinary download named `OTIS_diagnostics_log_<YYYY-MM-DD>_<HH-mm>.md` in local time (`src/ui/file_download.ts`); whether a save dialog appears or the file lands in the downloads folder is the browser's own setting. This is the one download route every browser offers, and no Chromium-only file-system API is used.

## Markdown rendering

`src/markdown/render_markdown.ts` renders reply text with `markdown-it` (`html: true`, `typographer: true`, `linkify: true`) then sanitises with DOMPurify — model output is untrusted, so sanitisation is mandatory and is the security boundary. Linkify is restricted to bare addresses with an explicit `http://` or `https://` scheme: the fuzzy email detection and the `ftp:`, `mailto:`, and `//` schemas are removed, so a guessed link on ordinary text cannot happen and a bare domain stays text; a missed link costs nothing, a false one is a visible defect. HTML passthrough is on so an inline tag the model writes (a `<br>`, a `<sub>`) renders as intended instead of appearing as literal text; DOMPurify strips scripts, event handlers, and unknown tags while keeping their text. Only Otis's replies are rendered as markdown; the user's own prompt is inserted as a text node. Fenced code blocks wrap (`white-space: pre-wrap`) rather than scroll horizontally, so nothing is ever clipped in the reading column.

Formulas render through KaTeX. The model writes LaTeX by default, in any of `$…$`, `$$…$$`, `\(…\)`, and `\[…\]`; the `@mdit/plugin-tex` tokeniser (`delimiters: "all"`) turns each into a math token before markdown-it's inline rules run, so nothing inside a formula is read as emphasis or an escape and the typographer never touches it. The tokeniser's `$$` and `\[` rules are block rules that fire only at the start of a line, so `src/markdown/display_math_within_paragraph.ts` adds the inline rules for a display pair written mid-sentence, rendered in display mode the way Pandoc and KaTeX's auto-render treat it. Each token's content goes to `katex.renderToString` with `throwOnError: false`, so a malformed formula renders as its source text in the error colour rather than failing the reply, and with `output: "html"`: the MathML accessibility branch is left out until the app's accessibility work, since DOMPurify strips its `semantics` and `annotation` wrappers and would leave the TeX source as a stray text node. The KaTeX markup then passes through DOMPurify like everything else. The dollar rule is Pandoc's: an opening `$` is not followed by a space, a closing `$` is neither preceded by a space nor followed by a digit, so a currency amount stays text. The renderer imports KaTeX's stylesheet, and a display formula wider than the reading column scrolls sideways (`otis_reply.css`) since a formula cannot wrap.

A resolved failure turn renders its system notice (`otis/system_notices.md`) and, beneath it, the state's payload — an HTTP status, the provider's message, a request id — as a fenced JSON block (`technical_detail_of`, `src/otis/system_notices.ts`); a state without a payload shows the sentence alone. A turn that cannot start at all shows its detail in a monospace block under the waiting-area state line.

## Theming

Themes switch via a `data-theme` attribute on the root plus scoped CSS custom properties, hand-rolled (`src/styles/theme_tokens.css`, applied by `src/theme/theme_application.ts`). Built themes: light, dark, pastel, and the two pure themes black on white and white on black. `theme_option_lines` in `theme_application.ts` is the single source: the appearance controls offer the soft themes on one line and the pure themes on a line of their own, positive polarity first on each; the flattened `theme_ids` is what the resolver accepts — exactly those ids, with a fallback to light; and the string catalogs carry one label per id. The two pure themes set canvas and ink to `#ffffff` and `#000000` (and the reverse), keep the accent equal to the ink so the primary actions invert, make the surfaces equal to the canvas, and use greys only for the secondary roles: muted text, borders, hover and code backgrounds. `src/app_router.ts` re-applies the current user's theme on every navigation. Themes apply to the app only — never to the cloud worlds (see CSS domains).

## CSS domains

Stylesheets belong to exactly one of four domains:

1. **Base** — `theme_tokens.css`: custom properties only, imported by every document (app, gallery, probe). The only sheet all domains may rely on.
2. **App UI** — `app.css` holds only what is app-wide: the shell (`html`, `body`, `#app`) and the element design system (`button`, `input`, `label`, headings, focus ring, box-sizing reset). Feature styling lives in feature sheets imported by their owning modules: `fixed_actions.css`, `conversation_page.css`, `prompt_box.css`, `otis_reply.css` (owned by the markdown renderer — every reply surface imports it transitively), `appearance_controls.css`, `preload_page.css`, `thinking_visual_overlay.css`, `log_export_overlay.css`, `animated_typography.css`, `away.css`, `thinking_visual_shelf.css`, `visual_representation.css`. The app-side visuals (`animated_typography`, `away`) and the overlay with its reveal button are theme-integrated app UI.
3. **Cloud worlds** — the worlds with their own distinct look, unrelated to the rest of the app: `clouds_in_the_sky`, `fractal_clouds`, and `fractal_clouds_WebGL`. Each mounts its whole scene in an open shadow root, so document CSS cannot match inside; the domain's sheets (`clouds_in_the_sky.css`, `fractal_clouds.css`, `fractal_clouds_WebGL.css`, `meadow.css`, `world_panels.css`, `performance_hint.css`, `fps_counter.css`) travel as `?inline` exports of their owning modules and are injected into the shadow root. They reference no theme tokens and pin the inherited properties (`color-scheme`, `color`, text rendering) on `:host`. Details and decisions: `experience/cloud_worlds_consolidation.md` (CSS — the shadow boundary).
4. **Dev pages** — the gallery and probe style their own chrome inline in their HTML.

## Fonts and preloading

Self-hosted font binaries live under `assets/fonts/`, each family with a `ttf/` source folder and a `woff2/` folder filled by `scripts/convert_ttf_fonts_to_woff2.mjs`. The licence and notice files stay under `public/fonts/` so they are served with the fonts they cover, as their licences require. `src/fonts/bundled_fonts.ts` imports each face by name with `?url`, so Vite emits it as a content-hashed asset and a replaced font arrives under a new URL; the emitted URL carries the deploy base already. Naming every face makes the declared list the shipped list — nothing unreferenced is emitted — and a file the asset tree does not hold fails the typecheck rather than a later render. The `@font-face` rules are built once at module load and registered at startup with `font-display: swap`, so each woff2 loads lazily. Bundled families: Atkinson Hyperlegible, Fira Code, DejaVu Serif, DejaVu Sans, DejaVu Sans Mono, and Noto Color Emoji (the COLRv1 build).

Noto Color Emoji sits ahead of the generic family in every font stack (`src/fonts/font_catalog.ts`, mirrored by the defaults in `theme_tokens.css`), so an emoji the system's own emoji font lacks — an older Windows misses the newer ones — still renders, and every emoji renders alike on every system.

To avoid a first-render font swap, first startup shows a preload screen (`src/preload/asset_preloading.ts`) that warms every bundled face and every KaTeX face via `document.fonts.load(...)` and decodes every representation's mugshot, since the picker shows them all before one is chosen, after the connection test and before onboarding. The KaTeX faces are declared by KaTeX's own stylesheet, whose font files Vite emits as hashed assets; `src/fonts/katex_faces.ts` mirrors that declaration list by family, weight, and style so the warming can name them. The warming is best-effort with a 60-second cap: the whole load is paid once, on a slow connection too, so no glyph or formula ever waits later. There is no service worker — warming just fills the ordinary HTTP disk cache. Scene images (`generated/visual_representations/<id>/<scene>.avif`) are generated from the PNG sources under `assets/` by `scripts/convert_png_sources_to_avif.mjs` on every dev and build run, and resolved through an `import.meta.glob` with `query: "?url"` so Vite emits them content-hashed; the tree is gitignored and absent before the first generating run, so a scene that does not resolve yields no image instead of a broken one. Each character folder holds exactly the five scene files the app loads — `Mugshot` (the picker and the Appearance page), `sit_with_me` (the welcome step), `thinking_on_a_rock` (the meet-Otis step), and `looking_into_the_distance` and `turning_to_you` (Otis's presence on the Conversation page) — named after what the picture shows, never after the page. Everything else (the pose sheet, the full-size face, cut-outs) lives in that folder's `_originals/`: a file or folder whose name starts with an underscore is sources-only, never converted and never shipped. Interface icons are SVG sources under `assets/icons/`, named after what they show (`chevron_down`, `chevron_up`), inlined into the bundle through `?raw` imports and stroked in `currentColor` so they take the theme's ink; the conversion script never touches them.

Bundled reading fonts precede the system font stack in `--font-body`/`--font-mono`: for a Unicode symbol with both a text glyph and a color-emoji glyph (e.g. ☁ U+2601, ☕ U+2615), the bundled font's own glyph renders if present, not the system's color-emoji font. An element that requires the color-emoji rendering must force it with the `U+FE0F` variation selector or an explicit emoji-first `font-family`; inheriting `--font-body` does not guarantee it.

## Testing

Vitest covers everything with a single correct answer: fast, offline, no API key. Test files live in `tests/`, mirroring `src/`, importing via the `@src` alias. Coverage includes the prompt assembler, storage round-trips, the tool loop and the notebook/realm/person-information tool handlers (asserting the exact plain-language result and error strings), and the localisation resolvers. Locale catalog completeness is a compile-time guarantee (each catalog is declared `satisfies UI_strings`), so tests cover behaviour, not completeness.

Whether Otis *behaves* well is not testable — not by unit tests, an eval harness, or reading transcripts. That is judged only by a real human using the app. Do not record test counts in docs; a milestone advances only when the whole suite is green ("suite green", never "N tests").

### Resource limits and spurious failures

A full run can take up to a minute and is memory-heavy. When many tests fail at once with OOM or crash messages and no real assertion behind them, it is the environment, not the code — yield per the Out-of-memory (OOM) rule in `CLAUDE.md`.

Running `tsc` and `vitest` in the same shell invocation — chained with `&&` or launched in parallel — intermittently makes Vitest fail at worker start with `TypeError: Cannot read properties of undefined (reading 'config')` across every suite at once. That is a worker-init race, not a code fault; run `npm test` as its own invocation and it passes.

## Naming conventions

`loose_snake_case` for variables, properties, methods, and non-class filenames; `Loose_snake_head_case` for classes and files containing them. Keep standard abbreviations normally cased (`DB`, `SQL`, `JSON`, `UI`, `API`); prefer full English words otherwise. Never start or end a name with an underscore. Treat filenames as case-sensitive even on Windows. Prefer the longer, semantically stronger name — a good name usually has three or more words (a strong preference, not a hard rule).
