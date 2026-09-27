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

TBD

## Testing

TBD
