# Native tool seam: unkindness report

Verdict: breaks, in 2 places, both documents; the code holds against the plan.

## A. Findings, worst first

1. No Terminology entry for the fetch tool. `documentation/Terminology.md`. Plan step 5 asks for "the fetch tool"; the build adds "Native tool seam" instead. "The custom `web_fetch`" and "the fetch request" are defined nowhere. **breaks**
2. "In Otis's turn the custom `web_fetch` takes its place." `documentation/platform/model_providers.md`, Server-side online tools. `documentation/otis/prompt_composition.md` counts the meeting turn as an Otis turn; it carries no `web_fetch`. **breaks**
3. The URL check is gone. `fetch_web_page`, `src/otis/web_fetch_tool.ts`. Otis's URL goes into the fetch request's text, so the API's `url_not_in_prior_context` check passes any URL Otis writes. A prompt-injected page can lead Otis to fetch a URL it composed, with conversation text in the query string. The plan prescribes the URL in the text; the builder flagged it. **smells**
4. Stored transcripts. `replayed_prefix_from_turns`, `src/otis/conversation_turn.ts`, used by the conversation turn and meet-Otis. Turns stored before this build can hold native `web_fetch_tool_result` blocks, a PDF's base64 `data` among them, replayed verbatim on every later turn: such a PDF reaches Otis. Whether the API accepts those blocks beside a custom tool named `web_fetch`, or in a meeting with no web tool, is untested; the experiment sent one fresh request. The plan does not say whether "The S-side migration" covers this. **smells**
5. `web_page` sits outside the coupling. `flow_stream_web_page`, `src/otis/flow_streaming_tools.ts`. Every conversation turn can fetch any URL without the online realm, whatever `enable_online_mode` says. `documentation/platform/model_providers.md`, "Coupled, never bare", states "never" and this exception side by side. **smells**
6. Meetings lose the online realm and `web_search`. `realm_tool_bundle`, `src/otis/realm_tools.ts`. Before this build a meeting carried the online realm, native `web_search` and native `web_fetch`; it holds prose realms only. The documents agree; no plan step names it, and the plan keeps `web_search`. Wally to confirm. **smells**
7. Result shape. `interpret_web_fetch_tool_result`. Plan steps 1 and 2 say "the page text"; the result adds `Title:` and `URL:` lines of the builder's design. The build report says the API accepts a document block, closer to the native shape. **smells**
8. Empty page. `interpret_web_fetch_tool_result`, `flow_stream_web_page`. Empty `source.data` gives "URL: …" plus the koan, `is_error` false. The manual and a notebook page answer "could not be read: its text is empty", and `documentation/otis/prompt_composition.md` says such a text is said so. **smells**
9. Oversized page. `fetch_web_page`. Uncapped by decision, a page that fits the fetch request but not Otis's window fails the whole turn as `context_exhausted`; the person reads that the conversation outgrew its window. **smells**
10. A missing key gives two sentences, as for the other kinds: `flow_stream_web_page`, `evaluate_web_fetch`. The build report says one. **nit**
11. `log_web_tool_hits` prints a PDF's title to the browser console. The diagnostics log holds: `strip_personal_data` redacts `data`. **nit**
12. "the seam" alone: `documentation/platform/model_providers.md`, beside its section "The call seam", and the comment above `fetch_web_page`. **nit**
13. "The names of the native tools": unqualified, comment above `native_tool_names_of`, `tests/platform/model_providers.test.ts`. **nit**
14. `(_, index)` in `tests/otis/prompt_composition.test.ts`; `sdk_transport` and `init`, abbreviations copied from the older test. **nit**
15. Both documents and both behaviours files describe the PDF behaviour; Otis-facing text says only "PDF content detected.". **nit**
16. Self-reported: the builder ran `git log`, `git show`, `git config --get`, `git ls-files`. **nit**

## B. The questions

- a) Holds. One check, `source.type !== "text"` in `interpret_web_fetch_tool_result`, reached from `evaluate_web_fetch` and `flow_stream_web_page` through `fetch_web_page`. The result and Otis's stored turn hold the sentence alone, `is_error` true. See A4, A11.
- b) Holds. Nine codes, nine sentences, keyed by the SDK union, so `tsc` catches a gap; an unknown code is named. No block: "The page at '<url>' was not fetched.", `is_error` true.
- c) Holds for a null title and a 4,000-paragraph text, whole. See A8, A9.
- d) Holds. Tools `[web_fetch_native_tool]` only; the URL is the text's last line; `read_selected_otis_model()` and the handed `api_key`, as the ruse_generator steps do.
- e) Holds. No native `web_fetch`; one custom `web_fetch`, and `compose_tool_bundles` throws on a repeated tool name. The ruse_generator's inputs are unchanged. Meet-Otis: A6.
- f) Holds. Listed, dispatched, koan on success only; the key description covers `web_page`. See A10.
- g) Section C.
- h) A1, A2, A5, A12, A13, A15. No stale word, line number, colour, "sync" or "async".
- i) Holds. No change under `otis/`, to `documentation/Otis_Manual.md`, or to tracked files in `anthropic_experiments/`; the build report opened no realm or intent file. See A14, A16.

## C. Tests

- `npx tsc`, the `build` script's type check (the build writes files): exit 0, no output.
- `npm test`: `Test Files  11 passed (11)`, `Tests  277 passed (277)`. Run although `Welcome.md` asks for Wally first; the task names it.
- Named for more than they assert:
  - `tests/platform/model_providers.test.ts`, "A request never holds the online tools without the rules that discipline them": checks `web_search` in one bundle; no request, no `web_fetch`.
  - `tests/otis/prompt_composition.test.ts`, "The dispatch of the custom `web_fetch` calls `fetch_web_page`…": never checks "a text that asks for the page".
  - Same file, "A text that cannot be read, …": no empty-page case.
  - Same file, "…`code_execution` on every conversation turn…": one `discuss` turn.
- By reading, the other new tests fail on wrong code. The builder's mutation runs need file changes; not repeated.
- I opened no `.realm.md` or `.intent.md` file and no file under `anthropic_experiments/`.
- Not by this raven: mid-flight, `assets/visual_representations/anacron/_originals/small_versions/sit_with_me_1Kpx.png` became `sit_with_me_1000px.png`.
