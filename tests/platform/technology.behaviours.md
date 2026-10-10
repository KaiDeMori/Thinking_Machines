# documentation/platform/technology.md

The behaviours below are the ones `documentation/platform/technology.md` states, in its words.

## Shorthands

- fflate is the zip library behind the Backup.
- The security boundary is the last step of the pipeline, the step that sanitises the result.
- The helpers are what the app offers in the browser console, all under one name, `otis`.
- The console log stream is made of lines tagged by channel, such as `[otis:realms]`.
- The storage prefix is `otis_dio_`.
- jsdom is a simulated browser.

## Static client

- The app runs entirely in the browser.
- The app's server delivers the app's own files: the page, the fonts, the images, and the manual.
- Some of the app's own files are delivered only when they are first needed.
- Beyond the app's own files, the hosted app's network traffic goes from the browser directly to Anthropic's API.
- The hosted app's network traffic to Anthropic's API goes through the Anthropic SDK.
- An image that a reply embeds through markdown is loaded by the browser from the address the reply names.
- A sound that a reply embeds through raw HTML that the markdown pipeline lets through is loaded by the browser from the address the reply names.
- A video that a reply embeds through raw HTML that the markdown pipeline lets through is loaded by the browser from the address the reply names.
- A link is opened only when the person clicks it.
- The traffic to Anthropic is authenticated with the API key the person brings.
- The API key the person brings is stored in the browser.
- The API key the person brings travels only to Anthropic.
- When Otis searches the web, the request uses Anthropic's web search tool.
- When Otis searches the web, the search runs on Anthropic's servers.
- The app learns whether Anthropic can be reached from the outcome of each request.
- When a request never reached Anthropic, the app learns that there is no connection.
- When a request is answered with an HTTP 401, the app learns that the API key is invalid.

## Target platform

- The app is made for a desktop or laptop computer with a screen, a keyboard, and a mouse.
- On a tablet, the app works, with quirks.
- The supported browsers are a recent Firefox and Chrome.
- Safari works as well.
- Every hotkey that uses `Ctrl` works with `Cmd` as well, so the hotkeys work the same on macOS.

## Build

- The app is a TypeScript project.
- `tsc` type-checks the app.
- Vite bundles the app.
- `npm run build` runs the type check first.
- `npm run build` bundles only when the type check passes.
- The result of `npm run build` is a static site with relative paths.
- The site that `npm run build` produces can be served from any path.
- Before every build, a script converts the PNG sources of the visual representations and the thinking visuals under `assets/` into AVIF files under `generated/`.
- Before every start of the dev server, a script converts the PNG sources of the visual representations and the thinking visuals under `assets/` into AVIF files under `generated/`.
- The script that converts the PNG sources re-encodes only the images that changed.
- The script that converts the PNG sources deletes the AVIF files whose source is gone.
- `npm run dev` starts the dev server.
- `npm run preview` serves the built site.
- `npm run launch` builds first.
- `npm run launch` then starts the dev server.
- `npm run launch` opens the dev server in a dedicated Chrome profile.
- Beside the app, the build emits the manual as one self-contained HTML file, `Otis_Manual.html`.
- The build emits the markdown source of the manual beside `Otis_Manual.html`.
- Beside the app, the build emits the dev pages under `src/dev/`.
- The dev server renders the manual on request.
- The bundle carries the Anthropic SDK.
- The bundle carries the libraries of the markdown pipeline (Markdown rendering): markdown-it with its TeX plugin, KaTeX, and DOMPurify.
- The bundle carries fflate, the zip library behind the Backup.
- The other scripts under `scripts/` build the favicons.
- The other scripts under `scripts/` build the preview images for shared links.
- The other scripts under `scripts/` build the web fonts.
- The other scripts under `scripts/` run by hand.

## Delivering an update

- An open page keeps running the version it loaded.
- A new version arrives with the next load of the page.

## Themes

- The theme is a preference.
- The theme is resolved through the theme catalog.
- The default theme is `light`.
- `apply_theme` writes the theme's id to the `data-theme` attribute of the document root.
- The stylesheets select their colour tokens by the `data-theme` attribute.
- The router applies the theme on every navigation.
- The Appearance page applies the theme live.

## Fonts

- The app ships its own font faces: Atkinson Hyperlegible, Fira Code, DejaVu Serif, DejaVu Sans, DejaVu Sans Mono, and Noto Color Emoji.
- The font faces are shipped as woff2 files.
- The build emits the woff2 files under content-hashed names.
- At boot, `register_bundled_fonts` injects one `@font-face` rule per face.
- The reading font, the code font and the text size are preferences.
- `apply_font` resolves the reading font, the code font and the text size through the font catalog.
- `apply_font` writes the body font, the mono font and the root font size to the document root.
- The router applies the reading font, the code font and the text size on every navigation.
- The Appearance page applies the reading font, the code font and the text size live.

## Diagnostics log

- The diagnostics log records the requests to the model.
- The diagnostics log records the responses to the requests to the model.
- The diagnostics log records every tool call.
- The diagnostics log records the start of a conversation turn.
- The diagnostics log records the outcome of a conversation turn.
- The diagnostics log records each onboarding step.
- The diagnostics log records every uncaught error.
- The diagnostics log records the fallbacks of the preferences, once per entry and page load.
- Each entry is a markdown block.
- The entries are stored in the browser, in their own database, `otis_dio_log`.
- The database `otis_dio_log` keeps only the most recent entries.
- On the dev server, the same entries are also written to files under `logs/`.
- The log is read through its export.
- `Ctrl+Shift+F` or `Cmd+Shift+F` opens the log's export on any page, in a full-page overlay.
- The overlay copies the log to the clipboard.
- The overlay saves the log as a file.
- The Configuration hub opens the same overlay with a button.
- The overlay opens even when the app failed to render.

## Markdown rendering

- Otis's replies render through one pipeline.
- Every other markdown text shown inside the app renders through the same pipeline.
- The last step of the pipeline sanitises the result.
- The last step of the pipeline is the security boundary.
- The pipeline is built on markdown-it, with its TeX plugin, which parses the markdown and renders it as HTML.
- The pipeline is built on KaTeX, which typesets formulas written in LaTeX notation.
- The pipeline is built on DOMPurify, which sanitises the HTML.

## Console helpers

- The app offers helpers in the browser console, all under one name, `otis`.
- Typing `otis` in the console shows every helper the running build offers.
- Some helpers exist in every build, the hosted one included.
- Other helpers exist only on the dev server.
- The helpers stand outside the app.
- The helpers read stored data directly, outside the storage seam.
- The helpers also show data that fails the storage seam's check.
- A failure inside a helper is reported in the console it was typed into.
- When a helper fails, the running app stays as it is.
- `otis.logging.on()` switches on the console log stream.
- The lines of the console log stream are tagged by channel, such as `[otis:realms]`.
- `otis.logging.off()` switches the console log stream off.
- The choice made with `otis.logging.on()` or `otis.logging.off()` is stored, so it survives a reload.
- After a confirmation, `otis.tabula_rasa()` deletes every localStorage entry whose name starts with the storage prefix `otis_dio_`.
- After a confirmation, `otis.tabula_rasa()` deletes every IndexedDB database whose name starts with the storage prefix `otis_dio_`.
- `otis.tabula_rasa()` exists in every build.

## Testing

- The tests run on Vitest.
- Vitest is configured in the `test` block of `vite.config.ts`.
- The tests run in jsdom, a simulated browser.
- Test files live under `tests/`.
- Test files are named `*.test.ts`.
- A shared setup file, `tests/setup.ts`, runs before the test files.
- `tests/setup.ts` stubs the browser features jsdom lacks.
- The test functions are available without imports.
- `tsconfig.json` includes `tests/`.
- `tsc` type-checks the tests with the rest of the project.
- `npm test` runs the suite once.
- `npm run test:watch` runs the suite in watch mode.
- A test file that needs a database imports `fake-indexeddb/auto` at its top.
- `fake-indexeddb/auto` provides IndexedDB inside jsdom.
