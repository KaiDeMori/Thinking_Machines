# Native tool seam: fix report

## a) The fixes

- A. `documentation/platform/model_providers.md`, Server-side online tools: the custom `web_fetch` takes the native one's place in the conversation turn, with the online realm; meet-Otis carries no online tool, native or custom.
- B. `online_realm_is_coupled` in `src/otis/realm_tools.ts` is the coupling predicate. It decides the conversation turn's realm bundle and gates `flow_stream_web_page`: "Online mode is off.", as an error, no koan. Documented in `documentation/otis/prompt_composition.md`, Flow streaming, and in "Coupled, never bare".
- C. `conversation_holds_URL` in `src/otis/web_fetch_tool.ts`, the first step of `fetch_web_page`, which both doors call. It reads user messages' text and every tool result: `tool_result` blocks and native blocks whose type ends in `_tool_result`. Assistant text, the recall message included, does not count. One sentence in each document.
- D. `fetch_web_page` sends `otis_thinking_type` and `read_selected_reasoning_effort()`, the values `run_conversation_turn` hands to `assemble_otis_prompt`. `call_model` builds the configuration with `otis_thinking_config`, without the binding: the request replays nothing. `model_providers.md`, Models and Thinking, amended.
- E. `documentation/Terminology.md`: "Fetch tool", after Native tool seam. It defines the fetch request too.
- F. `interpret_web_fetch_tool_result`: an empty or whitespace-only text gives "The page at '<URL>' could not be read: its text is empty.", as an error, so `web_page` adds no koan.
- G. See b.
- H. "the native tool seam" in `model_providers.md` and above `fetch_web_page`. The other bare "the seam's" in `model_providers.md` became "the call seam's". "The tool names of the native tools" above `native_tool_names_of`. In `prompt_composition.md` the bare "the seam's result" became "whose result".
- I. In `tests/otis/prompt_composition.test.ts` and its behaviours file: the gate, the guard in two tests, the thinking configuration, the empty page as a seam test and as a `web_page` case.

## b) Choices

- Guard placement: `Tool_dispatch` takes an optional second parameter, `conversation_so_far`. `drive_tool_loop` passes its messages plus the response that holds the calls, so a `web_search` result in that response counts. `compose_tool_bundles` and the coupled realm dispatch pass it on. The dispatch is the one channel from the loop to the tools; when a bundle is built, the turn's results do not exist yet. Optional, so one-argument calls in other test files type-check. A door called without it reads an empty conversation and fetches nothing.
- `fetch_web_page_max_tokens`: 8,000, room for a thinking block at the highest selectable effort, the call, and the one word.
- Gate test: a getter on a partial mock of `@src/anthropic/anthropic_models` turns `enable_online_mode` off per test. The realm bundle's coupling is computed at module load, so only the gate sees the override.
- Test names, all four kept, each given its missing assertion:
  - "A request never holds the online tools without the rules that discipline them": two requests through `run_otis_turn` and the stubbed transport, without and with the online realm, checking `web_search`, `web_fetch` and the listed realms.
  - "The dispatch of the custom `web_fetch` calls `fetch_web_page`…": asserts the request text's lines: the instruction, a blank line, the URL. "and no thinking configuration" left the name, since D made it false.
  - "A text that cannot be read, …": the case "a web page without text".
  - "…`code_execution` on every conversation turn…": one turn per intent of `available_intents`.
- Existing fetch tests in both files hand in a conversation or a prompt that holds the URL.

## c) Verification

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/otis/prompt_composition.test.ts tests/platform/model_providers.test.ts`: "Test Files  2 passed (2)", "Tests  115 passed (115)".
- Remaining failures: none.
- Line endings unchanged: CRLF files stay CRLF, `src/anthropic/anthropic_client_seam.ts` stays LF.

## d) Not done

- No live request. Unverified: that 8,000 tokens suffice, how each model fetches with adaptive thinking, and whether the verbatim rule stops a fetch the native check passed, such as a URL the person wrote without its scheme.
- A tool result can carry Otis's own earlier words, a notebook page or a previous conversation. The guard counts it, as the fix states.
- The full suite was not run: `Welcome.md` asks for Wally first.
- The comment on `enable_online_mode` and `documentation/otis/realms/realms.md` do not mention the gate. Neither was on the list.
- No git. Nothing under `otis/`, `Milestones/` or `anthropic_experiments/` changed, nor `Status.md` or `documentation/Otis_Manual.md`. I opened no `.realm.md` or `.intent.md` file.
