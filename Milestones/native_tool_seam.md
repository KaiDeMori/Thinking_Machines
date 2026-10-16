# The native tool seam

Content from outside the conversation enters Otis's window through the app. A native tool that brings anything in from outside, a page, a search result, runs inside a request of the app's own, and Otis receives the result as a custom tool's answer: Otis calls, the app answers, Otis goes on. The native `web_fetch` leaves Otis's tool list first.

Why: full control over the context window, and no PDF ever reaches Otis.

`code_execution` stays native. It computes on what Otis already has and brings nothing in from outside, so the seam does not govern it. It is one of Otis's tools to truth, checking math among other things, and it has never been an issue.

## Decided

- What crosses the seam looks to Otis like the native tool it replaces, in name, input and result shape, as far as the API lets it.
- No PDF reaches Otis. The rule is said once in Otis's prose, by Wally. The code enforces it without restating it. The manual tells the person, in Wally's words.
- The app's result for a PDF source is one sentence, `is_error`: "PDF content detected."
- A fetched page comes in whole. `max_content_tokens` is not set.
- The fourth kind of `flow_stream` is `web_page`, key: the URL. It uses the same fetch as the fetch tool and adds the koan.

## Steps

1. [ ] **The fetch tool.** A custom tool, name to be given by Wally. Input: the URL. Dispatch: one `call_model` call on the selected Otis model with the native `web_fetch` among its tools and the URL in the request text. Result: the page text from `source.data`. The API key reaches the bundle the way `ruse_generator_tool_bundle` receives it in `run_conversation_turn`.
2. [ ] **The seam.** One function: a `web_fetch_tool_result` block in, the page text or "PDF content detected." out. A fetch error gives one sentence per error code. The fetch tool and `flow_stream` both call it.
3. [ ] **`web_page`.** Added to `flow_stream_kinds` and to `evaluate_flow_stream`. The handler calls the fetch, then `followed_by_koan`. The call keeps its shape.
4. [ ] **The online realm.** `build_online_coupled_bundle` couples the realm's ground rules with the custom fetch tool instead of the native online tools. The realm's prose gets its no-PDF line, by Wally.
5. [ ] **`web_search`.** Decided below, then built the same way as the fetch tool, or left as it is.
6. [ ] **Documentation.** `documentation/otis/prompt_composition.md`: the tool bundles, the realm section, the flow streaming section. `documentation/Terminology.md`: the kinds of flow streaming, the fetch tool. `documentation/platform/model_providers.md`: the native tools. `documentation/Otis_Manual.md`: the person's line, by Wally.
7. [ ] **Tests.** For the four kinds of `flow_stream`, the fetch tool and the seam. There are none for the three built kinds today. The tests are organised one per documentation file, and `prompt_composition.md` has no test file yet.

## Open

- The fetch tool's name. `web_fetch`, if the API lets a custom tool carry a native tool's name once the native one is gone; a near name otherwise. One raven, one question.
- `web_search`. Its results carry `encrypted_content`, not plain text, so the wrapped form may not have a text to hand over. One raven, one question, before the decision.
- Whether this ships as 2.2, or inside 2.1. Wally.

## Out of scope

- Where the native tools run and who runs them.
- The S-side migration.
- Everything the hard rule does not name.
