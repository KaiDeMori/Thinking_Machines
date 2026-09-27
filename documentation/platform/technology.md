# Technology

TBD

## Static client

TBD

## Target platform

TBD

## Build

TBD

## Delivering an update

Not implemented.

TBD

## Diagnostics log

Source folder: `src/diagnostics/`.

The diagnostics log records the requests to the model and their responses, every tool call, and the start and the outcome of every conversation turn. It also records each onboarding step, every uncaught error, and every fallback. Each entry is a markdown block. The entries are stored in the browser, in their own database, `otis_dio_log`, which keeps only the most recent ones. On the dev server, the same entries are also written to files under `logs/`.

The log is read through its export: `Ctrl+Shift+F` or `Cmd+Shift+F` opens it on any page, in a full-page overlay that copies the log to the clipboard or saves it as a file. The overlay opens even when the app failed to render.

## Markdown rendering

Source folder: `src/markdown/`.

Otis's replies and every other markdown text the app shows render through one pipeline. Model output is untrusted, so the last step of the pipeline sanitises the result, and that step is the security boundary.

The pipeline is built on these libraries:

- markdown-it — parses the markdown and renders it as HTML.
- KaTeX — typesets formulas written in LaTeX notation.
- DOMPurify — sanitises the HTML.

## Console helpers

Source folders: `src/dev/` and `src/diagnostics/`.

The app offers helpers in the browser console, all under one name, `otis`: typing `otis` in the console shows every helper the running build offers. Some helpers exist in every build, the hosted one included, and others only on the dev server.

Where a helper differs from the rest of the app:

- A failure inside a helper lands in the diagnostics log as an uncaught error, and the running app stays as it is, also when the failure is a vaulted value that is present and cannot be read.
- The dump helpers, `otis.dump_notebook()` and `otis.dump_meetings()`, read stored data directly, outside the storage seam, so they also show data that fails the seam's check.

`otis.logging.on()` switches on the console log stream, lines tagged by channel such as `[otis:realms]`, and `otis.logging.off()` switches it off. The choice is stored, so it survives a reload.

`otis.tabula_rasa()` deletes every localStorage entry and every IndexedDB database whose name starts with the storage prefix `otis_dio_`, after a confirmation. It exists in every build.

## Testing

TBD
