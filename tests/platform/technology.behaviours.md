# documentation/platform/technology.md

The behaviours below are the ones `documentation/platform/technology.md` states, in its words.

## Shorthands

- The security boundary is the last step of the pipeline, the step that sanitises the result.

## Static client

- Beyond the app's own files, the hosted app's network traffic goes from the browser directly to Anthropic's API.
- The hosted app's network traffic to Anthropic's API goes through the Anthropic SDK.
- A link is opened only when the person clicks it.
- The traffic to Anthropic is authenticated with the API key the person brings.
- The API key the person brings is stored in the browser.
- The API key the person brings travels only to Anthropic.
- When Otis searches the web, the request uses Anthropic's web search tool.
- When Otis searches the web, the search runs on Anthropic's servers.
- The app learns whether Anthropic can be reached from the outcome of each request.
- When a request never reached Anthropic, the app learns that there is no connection.

## Target platform

- Every hotkey that uses `Ctrl` works with `Cmd` as well, so the hotkeys work the same on macOS.

## Build

- Beside the app, the build emits the manual as one self-contained HTML file, `Otis_Manual.html`.

## Themes

- The theme is a preference.
- The theme is resolved through the theme catalog.
- `apply_theme` writes the theme's id to the `data-theme` attribute of the document root.
- The Appearance page applies the theme live.

## Fonts

- The reading font, the code font and the text size are preferences.
- `apply_font` resolves the reading font, the code font and the text size through the font catalog.
- `apply_font` writes the body font, the mono font and the root font size to the document root.
- The router applies the reading font, the code font and the text size on every navigation. The router applies the theme on every navigation.
- The Appearance page applies the reading font, the code font and the text size live.

## Diagnostics log

- The diagnostics log records the requests to the model. The diagnostics log records the responses to the requests to the model.
- The diagnostics log records every tool call.
- The diagnostics log records the start of a conversation turn. The diagnostics log records the outcome of a conversation turn.
- The diagnostics log records every uncaught error.
- The diagnostics log records the fallbacks of the preferences, once per entry and page load.
- The entries are stored in the browser, in their own database, `otis_dio_log`.
- The database `otis_dio_log` keeps only the most recent entries.
- The log is read through its export.
- The overlay copies the log to the clipboard. The overlay saves the log as a file.
- The Configuration hub opens the same overlay with a button.
- The overlay opens even when the app failed to render.

## Markdown rendering

- Every other markdown text shown inside the app renders through the same pipeline.
- The last step of the pipeline sanitises the result.
- The last step of the pipeline is the security boundary.
- The pipeline is built on DOMPurify, which sanitises the HTML.
