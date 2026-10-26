# documentation/otis/prompt_composition.md

The behaviours below are the ones `documentation/otis/prompt_composition.md` states, in its words.

## Shorthands

- The fetch request is the one `call_model` request that `fetch_web_page` makes with the turn's API key.

## Flow streaming — a tools concern

### The custom `web_fetch`

- The dispatch of the custom `web_fetch` calls `fetch_web_page`, which makes one `call_model` request with the turn's API key, the fetch request: on the model of the conversation, handed in beside the API key, not on the default's, with the native `web_fetch` as its one tool, a text that asks for the page and holds the URL on a line of its own, and its own output cap, `fetch_web_page_max_tokens`.
- For a URL that stands only in Otis's own text, or nowhere, no request is made, and the result is the one sentence `That URL is not in the conversation.`, as an error.
- The fetch request does not loop on `pause_turn`.
