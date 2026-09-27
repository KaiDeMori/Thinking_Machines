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

Every fallback is written to the diagnostics log.

TBD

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
