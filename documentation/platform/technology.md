# Technology

The technical ground the app stands on: where it runs, how it is built and tested, and the facilities every part of the app shares.

## Static client

Source folder: `src/anthropic/`.

The app runs entirely in the browser. Its server delivers the app's own files, the page, the fonts, the images, and the manual, some of them only when they are first needed. Beyond those files, the hosted app's network traffic goes from the browser directly to Anthropic's API, through the Anthropic SDK. What a reply embeds, an image through markdown, or a sound or a video through raw HTML that the markdown pipeline lets through, is loaded by the browser from the address the reply names; a link is opened only when the person clicks it. The traffic to Anthropic is authenticated with the API key the person brings, which is stored in the browser and travels only to Anthropic. When Otis searches the web, the request uses Anthropic's web search tool, and the search runs on Anthropic's servers.

The app learns whether Anthropic can be reached from the outcome of each request: a request that never reached Anthropic means there is no connection, and an HTTP 401 means the API key is invalid.

## Target platform

The app is made for a desktop or laptop computer with a screen, a keyboard, and a mouse. On a tablet, the app works, with quirks.

The supported browsers are a recent Firefox and Chrome. Safari works as well.

Every hotkey that uses `Ctrl` works with `Cmd` as well, so the hotkeys work the same on macOS.

## Build

Source: `package.json`, `vite.config.ts`, `tsconfig.json`, and `scripts/`.

The app is a TypeScript project, type-checked by `tsc` and bundled by Vite. `npm run build` runs the type check first and bundles only when it passes. The result is a static site with relative paths, so it can be served from any path. Before every build and every start of the dev server, a script converts the PNG sources of the visual representations and the thinking visuals under `assets/` into AVIF files under `generated/`, re-encoding only the images that changed and deleting the AVIF files whose source is gone.

`npm run dev` starts the dev server, and `npm run preview` serves the built site. `npm run launch` builds first, then starts the dev server and opens it in a dedicated Chrome profile.

Beside the app, the build emits the manual as one self-contained HTML file, `Otis_Manual.html`, with its markdown source beside it, and the dev pages under `src/dev/`; the dev server renders the manual on request. The build also writes `otis_server_version.json` beside `index.html` (`otis_server_version_plugin`, `src/otis_version/otis_server_version_plugin.ts`): the Otis version from `otis_client_version_VQXZKJ`, the commit hash the build was made from, and whether the working tree held uncommitted changes, read with git at build time, so the file states which commit the server runs. A release build is made from a clean commit, so the flag is false. The dev server and the tests write no such file. The bundle carries these libraries: the Anthropic SDK, the libraries of the markdown pipeline (Markdown rendering), and fflate, the zip library behind the Backup.

The other scripts under `scripts/` build the favicons, the preview images for shared links, and the web fonts. They run by hand.

## Delivering an update

An open page keeps running the version it loaded, and a new version arrives with the next load of the page. `index.html` and `otis_server_version.json` are served with `Cache-Control: no-cache` through `public/.htaccess`, which the build places beside them, so the next load of the page is the current build. The hashed files cache long, since a changed file gets a new file name. Two version numbers exist: the client version, `otis_client_version_VQXZKJ`, in the running code, and the version the build writes into `otis_server_version.json`; nothing in the app reads the file. A release that raises the database version asks once at the next load, through the update notice: the Backup is made, then the upgrade handler moves the stored data, as `documentation/platform/data_and_storage.md` describes. The in-app update check that `Tasks/Notes/otis_2_update.md` decided, a background fetch of the server's version on every transition, is not built: it serves only a page kept open across releases, and the next load serves everyone else.

## Themes

Source folder: `src/theme/`.

The theme is a preference, resolved through the theme catalog, with `light` as its default. `apply_theme` writes the theme's id to the `data-theme` attribute of the document root, and the stylesheets select their colour tokens by it. The router applies the theme on every navigation, and the Appearance page applies it live.

## Fonts

Source folder: `src/fonts/`.

The app ships its own font faces: Atkinson Hyperlegible, Fira Code, DejaVu Serif, DejaVu Sans, DejaVu Sans Mono, and Noto Color Emoji, as woff2 files that the build emits under content-hashed names. `register_bundled_fonts` injects one `@font-face` rule per face at boot. The reading font, the code font and the text size are preferences; `apply_font` resolves them through the font catalog and writes the body font, the mono font and the root font size to the document root. The router applies them on every navigation, and the Appearance page applies them live.

## Diagnostics log

Source folder: `src/diagnostics/`.

The diagnostics log records the requests to the model and their responses, every tool call, and the start and the outcome of a conversation turn. It also records each onboarding step, every uncaught error, and the fallbacks of the preferences, once per entry and page load. From the version check, `pass_database_version_check` in `src/database_version_check.ts`, it records each event in an entry headed `version check`: the database version seen on every start, the update notice shown, the Backup handed to the browser or the Backup failed, the database opened at the raised version or the open failed, and the database version that could not be read. Each entry is a markdown block. The entries are stored in the browser, in their own database, `otis_dio_log`, which keeps only the most recent ones. On the dev server, the same entries are also written to files under `logs/`.

The log is read through its export: `Ctrl+Shift+F` or `Cmd+Shift+F` opens it on any page, in a full-page overlay that copies the log to the clipboard or saves it as a file, and the Configuration hub opens the same overlay with a button. The overlay opens even when the app failed to render.

## Markdown rendering

Source folder: `src/markdown/`.

Otis's replies and every other markdown text shown inside the app render through one pipeline. Model output is untrusted, so the last step of the pipeline sanitises the result, and that step is the security boundary.

The pipeline is built on these libraries:

- markdown-it, with its TeX plugin — parses the markdown and renders it as HTML.
- KaTeX — typesets formulas written in LaTeX notation.
- DOMPurify — sanitises the HTML.

## Console helpers

Source folders: `src/dev/` and `src/diagnostics/`.

The console helpers are the builder's tools, offered in the browser console under the one name `otis`; some exist in the hosted build as well. They stand outside the app and outside the seam's guarantees, and each does what it is for. The documentation reasons about the app as if they did not exist.

Beside them, two console lines per model response, never the person's, never Otis's, never the diagnostics log's: the `[usage]` line, the response's usage block with its cache counts (`record_model_usage`), and the `[cache check]` line, what the cache clock said before the send against what the first response's usage block says the cache did (`src/dev/cache_check.ts`): warm or cold as said, cold though said warm, or a partial read that says the prefix changed, with the gap, the TTL and the counts. The helper `otis.cache_keep_alive()` sends one cache keep-alive for the active conversation (`documentation/platform/model_providers.md`, Caching) and prints whether it read the cache.

## Testing

Source folder: `tests/`.

The tests run on Vitest, configured in the `test` block of `vite.config.ts`, in jsdom, a simulated browser. Test files live under `tests/` and are named `*.test.ts`. A shared setup file, `tests/setup.ts`, runs before them and stubs the browser features jsdom lacks. The test functions are available without imports, and `tsconfig.json` includes `tests/`, so `tsc` type-checks the tests with the rest of the project. `npm test` runs the suite once, and `npm run test:watch` runs it in watch mode.

A test file that needs a database imports `fake-indexeddb/auto` at its top, which provides IndexedDB inside jsdom.

Test files: one per subject document of `documentation/`, `tests/<folder>/<document>.test.ts`, beside the behaviours file `tests/<folder>/<document>.behaviours.md` that lists, in the document's words, the behaviours the test file asserts. The files under `tests/platform/` exist.
