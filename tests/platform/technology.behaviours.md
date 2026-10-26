# documentation/platform/technology.md

The behaviours below are the ones `documentation/platform/technology.md` states, in its words.

## Shorthands

- The security boundary is the last step of the pipeline, the step that sanitises the result.

## Static client

- A link is opened only when the person clicks it.
- The API key the person brings travels only to Anthropic.

## Themes

- The theme is a preference.

## Fonts

- The reading font, the code font and the text size are preferences.

## Diagnostics log

- The entries are stored in the browser, in their own database, `otis_dio_log`.

## Markdown rendering

- Every other markdown text shown inside the app renders through the same pipeline.
- The last step of the pipeline sanitises the result.
- The last step of the pipeline is the security boundary.
- The pipeline is built on DOMPurify, which sanitises the HTML.
