# Read aloud — the task

Otis's reply can be read aloud. A press on the Read aloud button sends the reply's spoken text to OpenAI's speech endpoint, in pieces when it is long, and stitches the returned audio into one file; when the audio has arrived, the browser's native audio player takes the button's place, and the person plays it from there. The feature needs an OpenAI API key, which is optional and per install; without a stored key nothing of the feature exists in the interface. Each person chooses a voice on the Appearance page and can hear a sample of it. Nothing is kept: the audio lives in memory for one reading.

This file is the task, not an implementation plan. It fixes the decisions, the vocabulary, and the milestones with their order. Every milestone gets its own precise plan in the shape of `Tasks/model_selection.md`, written in its own chat before any implementation, and that plan names files, functions, tests, and documentation sections.

Register: plain, precise engineering English. No line numbers anywhere in this task or in the plans that follow it; refer to files, functions, sections, and concepts by name.

## Decisions already made

These are settled with the user and are not open for any plan or implementer.

- The feature is named "Read aloud", identifier `read_aloud`, German label "Vorlesen". There is no mode: a press on the Read aloud button requests the reading of the shown reply, nothing more. The button carries the feature's name as its label.
- The provider is OpenAI, the endpoint `POST /v1/audio/speech`, the model `gpt-4o-mini-tts`, pinned to one snapshot by a constant. The legacy models `tts-1` and `tts-1-hd` are not used. The Realtime API and Chat Completions audio are different products and are not alternatives.
- The OpenAI API key is optional and per install, stored beside the Anthropic key. A key that is entered is stored only after its connection test passed; a failed test stores nothing. An emptied key field commits as removal, without a test. The first-startup path is unchanged: it continues on the Anthropic test alone.
- The connection test is `GET /v1/models` with the key, the "is it accepted" check and nothing more. Every other problem with the key, such as a missing permission or a blocked endpoint, surfaces later as an error the person solves in the OpenAI console.
- One availability map, feature to required key, with one entry today. Every read-aloud element in the interface reads that map, never the key store. No stored key, no interface element: no Play, no Pause, no voice selection. No disabled placeholders, no hint that a key is missing; the manual explains the requirement.
- Playback uses the browser's native audio player, an audio element with the `controls` attribute. The app builds no playback control of its own: no Play, no Pause, no progress display. Pause, resume, seek, volume, playback speed, and the "Save audio as" entry of the player's menu are the player's, and all of them are welcome. The app builds no download feature of its own; the manual names the player's save entry.
- One inline element on the Conversation page, in one slot: the Read aloud button. A press requests the audio; the button is disabled and shows a generating state while the request runs; when the audio has arrived, the audio player takes the button's place in the same slot. The player is not in the DOM before that. Whether the slot sits beside Otis's presence at the top or beneath the reply is decided by the user in the browser, trying both.
- Nothing plays without the person's press on the player's play control. The reason is measured, not assumed: Firefox's default autoplay policy refuses a `play()` call issued later than five seconds after the click that started the request, and a request takes longer than that. A press on a loaded player is always accepted.
- A reading starts as one speech request for the whole spoken text. A request the endpoint refuses for its length is halved at the paragraph boundary nearest its middle, or sentence end, or whitespace, in that order, and both halves are requested in parallel, each halved again on refusal; a refusal that is not about the length fails the reading. The responses are concatenated in order into one Blob, the stitched audio, which is the player's source; the audio is complete before the player appears. Quality before speed: no piece is cut that the endpoint would have accepted whole, so a reply gets the fewest seams possible, and the wait is the generation of the largest piece, about ten milliseconds per character. The reasons are measured, not assumed: the endpoint's limit is 2000 tokens counted by the endpoint and no client-side count is reliable; the refusal arrives within a second, before any generation; and a Blob of the constant-bitrate mp3 responses plays in the native player with the exact duration, seeks correctly, and saves as a valid file.
- A change of the shown reply ends the reading and restores the button: a flip to another turn, a new turn, leaving the page. The audio and its object URL are released at that point.
- The reading speaks Otis's reply text of the shown turn. A failed request restores the button and shows one quiet line beneath it.
- One voice tone prompt, sent unchanged as `instructions` with every request, the reading and the voice sample alike. It is short and directive in the form of OpenAI's own examples, written in English, and may end up empty if the experiments show the default delivery is right. It describes tone and pace, never an accent. It lives under `otis/`, is authored by hand, and is judged by listening only.
- The voice is a per-user choice, a field on the user record with a default from a constant. It is chosen on the Appearance page and nowhere else; onboarding does not ask for it. The voice selection is a select element listing every voice of the model, and a button that plays the voice sample: one predefined sentence per interface language, through the same seam and the same prompt as a reading.
- No audio is kept by the app: no store, no cache, no download feature of its own. A reading exists in memory and is gone when it ends; what the person saves through the player's menu is theirs.
- The spoken text is derived from the markdown-it token stream of the reply, the same parser configuration the renderer uses. No regular expressions over markdown, no scraping of HTML.
- Speech pieces are cut at paragraph boundaries first, sentence ends second, whitespace last, and nowhere else.
- Mixed-language text, accents, and the `speed` parameter are ignored. The endpoint has no language parameter and infers the language from the input text; that is accepted as it is.
- The OpenAI code lives in `src/openai/` beside `src/anthropic/`, with its own seam, its own key format guard, and its own connection outcome. The two providers share no type. The calls are plain `fetch`; no OpenAI SDK is added.
- The speech model, the voice list as a typed union with its runtime list, and the default voice are hand-edited constants in `src/openai/openai_models.ts`. The hidden model selection on the Technical Configuration page stays Anthropic-only.
- The OpenAI key is left out of the backup archive like the Anthropic key. The voice field rides in the archive with the user record.
- The diagnostics log records every speech request with its text and parameters, never the audio bytes.
- OpenAI's usage policy requires disclosure that the voice is generated. The manual's chapter states it; nothing else is needed.
- Cost is not a consideration anywhere in this task.

## Vocabulary

- Read aloud, `read_aloud` — the feature, and the label of its button.
- Reading — one run of the feature on one reply, from the press on the Read aloud button to the player's removal.
- Spoken text — what the token walk produces from a reply: plain text in block order, with the skip rules applied.
- Speech piece, `speech_piece` — the text of one speech request: the whole spoken text, or one half of a refused piece.
- Speech request — one call of the speech endpoint for one speech piece, returning audio.
- Stitched audio — the one Blob made of the speech pieces' responses in order; the player's source.
- Audio player — the audio element with the browser's native controls that takes the button's place.
- Generating state — the disabled Read aloud button while the speech request runs.
- Voice, `voice` — one of the model's built-in voice names; the per-user choice.
- Voice sample, `voice_sample` — the predefined sentence and its playback on the Appearance page.
- Voice tone prompt, `voice_tone_prompt` — the one prose file that fills `instructions`.
- Voice selection — the select element and the voice sample button on the Appearance page.
- Availability map — the map from a key-dependent feature to the key it requires.
- Speech provider — OpenAI, in the documentation; the Anthropic seam remains the model provider.

## Provider facts

Researched before this task; the experiments confirm what the app relies on.

- `POST https://api.openai.com/v1/audio/speech`, JSON body, `Authorization: Bearer <key>`. The response body is the audio file.
- Parameters: `model`, `input` (documented as at most 4096 characters; not enforced), `voice`, `instructions` (only on `gpt-4o-mini-tts`), `response_format` (`mp3` by default; `opus`, `aac`, `flac`, `wav`, `pcm`), `speed` (reported ignored by the new model, not used), `stream_format` (not used).
- The model page states a cap of 2000 input tokens per request for `gpt-4o-mini-tts`. The experiments show it is the only enforced limit, about 4.3 characters per token for German, refused with a 400 within a second whose message names both numbers.
- Snapshots: `gpt-4o-mini-tts-2025-12-15` (the default, better multilingual pronunciation) and `gpt-4o-mini-tts-2025-03-20`. One community thread reports weaker instruction-following on the newer snapshot; both are tried.
- Voices of the model: `alloy`, `ash`, `ballad`, `coral`, `echo`, `sage`, `shimmer`, `verse`, `marin`, `cedar`. OpenAI recommends `marin` and `cedar`. The voices are tuned for English; German and Spanish quality is a listening test.
- No language parameter. The model infers the language from the input text.
- The official SDK offers `dangerouslyAllowBrowser`, and community examples call the speech endpoint from browser pages with plain `fetch`. The CORS behaviour of the speech endpoint is confirmed by the first experiment, not assumed.
- `GET https://api.openai.com/v1/models` with the key answers 200 on an accepted key and 401 on a rejected one, the same shape as the Anthropic connection test.

## Constraints for every agent

- Reason from the code and from `documentation/` (start at `documentation/INDEX.md`). The implementer reads `tests/` only to keep and extend the tests.
- Naming: `loose_snake_case` for files and identifiers, `Loose_snake_head_case` for classes; standard abbreviations keep their casing (`UI`, `API`, `DB`); full English words, no abbreviations like `img` or `ctx`. Existing names are never changed.
- Comments explain why and how, never what; no doc comment that restates a name; no history, no dates, no values.
- Prose in docs is never hard-wrapped; one paragraph is one line.
- No `aria` attributes.
- No git, ever — no `git` or `gh` command of any kind, no worktrees, no stash, no log.
- No servers — no `dev`, `preview`, or `launch`. `npx tsc` and targeted `npx vitest run <file>` only, never both at once, never the full suite.
- No memories, no writes outside this repository, no writes into any temp folder.
- Ignore `chrome_user_profile`, `dist`, `node_modules`, `archive`.
- Under memory pressure (`tsc` reports out of memory, many tests crash at once with no assertion behind them): stop and report; do not retry.
- Migration is irrelevant; this is pre-alpha and the state is cleared before testing.
- Every claim in the report names the file and the function it comes from, so it can be verified against the code.
- Every agent runs on an explicitly named model, never on Fable; the session model verifies every agent claim against the code before relaying it (`prompts/Workflows_and_reviews.md`).

## Milestones

The order is dependency order. Each milestone closes with `tsc` clean and its touched test files green; the last one closes with the full suite and the production build. The user verifies every milestone in the browser before the next one starts.

### Milestone 1 — Speech experiments

A throwaway spike beside `anthropic_experiments/`, in `openai_experiments/read_aloud_probe/`: one `index.html` with an inline script and no build step, served over HTTP, the key pasted at runtime and never committed, plus a `README.md` that records the findings in the shape of `anthropic_experiments/README.md`. Nothing here ships. The user runs it and listens; the write-up is the evidence every later milestone cites.

Questions the probe answers:

- Whether a static page can call the speech endpoint browser-direct with plain `fetch`, and what a CORS block looks like as opposed to a 401.
- Whether `GET /v1/models` with the key is the right acceptance check.
- How each voice sounds in German, Spanish, and English on the same text, which voice becomes the default, and which voices deserve a hint later.
- Whether a voice tone prompt improves the delivery at all: none, one short directive line, and a few lines in the form of OpenAI's examples, on both snapshots.
- Whether `mp3` plays cleanly from a Blob URL in the native audio player in Firefox and Chrome.
- Where the request cap on German text lies and what the error looks like; the documented 4096 characters did not refuse 4999. The rule for a longer spoken text follows from the number.
- How the generation time grows with the text length, since the whole generation happens before the player appears.
- What the model does with markdown residue: a stray emphasis marker, a code span, a formula, a link, an emoji. This sets the first speak-and-skip rules.

The autoplay policy, the stitching of pieces, and Media Source Extensions were answered on the way and are recorded in the README.

Done when the README states plainly whether the browser call works and with which headers, names the default voice and the snapshot, records the chosen prompt draft or that none is used, the cap observed and the rule derived from it, the generation time per character, and the residue findings.

### Milestone 2 — The OpenAI key

The key enters the app, and the availability map exists.

- `src/openai/openai_models.ts`: the speech model snapshot, the `Speech_voice` union with its runtime list, and the default voice, with a doc comment that these are hand-edited constants.
- `src/openai/openai_api_key_format.ts`: the well-formedness guard, in the shape of `src/anthropic/api_key_format.ts`.
- `src/openai/openai_connection_outcome.ts`: the outcomes `connection_ok`, `invalid_api_key`, `request_failed`, with the missing-HTTP-status signature, in the shape of `src/anthropic/connection_outcome.ts`.
- `src/openai/openai_client_seam.ts`: `verify_openai_api_key_connection` over `GET /v1/models`, plain `fetch`. The speech request joins this file in Milestone 4.
- `src/storage/technical_config_storage.ts`: `thinking_machines.openai_api_key` with read, write, and clear. `src/backup/persistence_sweep.ts`: the key joins `local_storage_keys_left_alone`.
- The availability map: one module holding the typed feature list, the key each feature requires, and `is_feature_available`. Its one entry is `read_aloud`.
- `src/pages/technical_config_page.ts`: a second section for the OpenAI key with its input, its Test, and its outcome line. Success stores the key and stays on the page; an emptied field removes the key. The Anthropic section, its navigation on success, and the first-startup path are untouched.
- UI strings under `technical_config` for the heading, the outcome lines, and the test.
- Tests: the guard, the storage entries, the connection outcome, the page section, the availability map.

Done when the user has stored a key through the page, seen a rejected key refused, removed the key by emptying the field, and confirmed the archive leaves the key out.

### Milestone 3 — Spoken text

The pure core, fully testable offline.

- `src/markdown/render_markdown.ts` exposes the configured parser's token stream through one exported function, so the renderer and the spoken text share one configuration and the sanitiser stays the security boundary for HTML alone.
- `src/read_aloud/spoken_text.ts`: the token walk. First rules, adjusted by the experiments: paragraphs, headings, list items, and blockquotes are spoken; link text is spoken without the address; inline code is spoken as its text; code blocks, formulas, tables, and images are skipped; emoji are removed. The output is the spoken text as one string, the blocks joined in reading order by a blank line.
- `src/read_aloud/speech_pieces.ts`: `halve_piece(piece)` cuts one piece at the paragraph boundary nearest its middle, or the sentence end, or the whitespace, in that order, and returns null for a piece that cannot be cut.
- Tests: one case per token kind, the skip rules, the block joining, the halving at each boundary kind, a piece that cannot be cut, an empty reply, a reply that is only skipped content.

Done when the tests are green and the user has read the spoken text of a few real replies printed to the console.

### Milestone 4 — The reading

The feature works on the Conversation page with the default voice.

- `openai_client_seam.ts`: `request_speech` for one speech piece, returning the audio as a Blob, with the request failures classified the way the Anthropic seam classifies them and the over-limit 400 as its own outcome, and every request logged through `src/diagnostics/file_log.ts` with text and parameters.
- `otis/read_aloud/voice_tone_prompt.md`, imported with `?raw`, its content the experiment's draft.
- `src/read_aloud/reading_audio.ts`: `request_reading_audio(spoken_text, voice)` requests the whole spoken text through the seam, halves a piece on the over-limit outcome and requests both halves in parallel, fails on any other outcome, and returns the stitched audio as one Blob of type `audio/mpeg` in reading order.
- `src/read_aloud/read_aloud_slot.ts` and its stylesheet: the one slot with the states `idle`, `generating`, `ready`, `failed`. In `idle` it shows the Read aloud button; in `generating` the disabled button with its generating label; in `ready` the audio element with the `controls` attribute and the stitched audio's object URL as its source; in `failed` the button and the quiet line beneath it. A press on the button calls `request_reading_audio`. `dispose` pauses the audio, revokes the object URL, removes the audio element, and returns to `idle`. Nothing is stored, nothing plays by itself.
- `src/pages/conversation_page.ts`: the slot exists only when `read_aloud` is available; it takes the shown turn's reply text through `reply_text_of_transcript` and the spoken text; the slot is disposed on every change of the shown turn and on leaving the page. Placement by the user's browser trial, both positions tried.
- UI strings under a new `read_aloud` section: the button label, the generating label, and the failure line.
- Tests: the reading audio with a stubbed seam that refuses above a length, covering the pieces, the halving, the order of the stitch, and a failure; the slot's state transitions with a stubbed reading audio, the elements present per state, the disposal, the page without a key.

Done when the user has heard replies read in the three languages through the native player, flipped away mid-reading, and seen a failed request restore the button with the line.

### Milestone 5 — The voice choice

- `src/storage/user_store.ts`: the `voice` field on `Stored_user`, null meaning the default; a read that validates the stored value against the voice list and falls back to the default.
- `src/pages/user_appearance_page.ts`: the voice selection, built in `render_user_appearance_page` and not in `build_appearance_controls`, so the onboarding appearance step never shows it. Present only when `read_aloud` is available. The select commits on change; the voice sample is a second slot of the same kind as the reading's, its spoken text the sample sentence in the selected voice, disposed on every change of the select.
- The voice sample sentence as a UI string per interface language, with the heading, the label, and the button text, under `appearance`.
- The reading and the voice sample read the current user's voice.
- Tests: the field's default and validation, the page with and without a key, the sample's request parameters.

Done when the user has switched voices, heard the sample in each interface language, and heard a reading follow the choice.

### Milestone 6 — Closing

- `documentation/Otis_Manual.md`: a subsection under "The conversation" for reading aloud, including the disclosure sentence; the Appearance list gains the voice; "Technical Configuration" gains the OpenAI key; "When something fails" gains the failed reading; the glossary gains the terms.
- `documentation/experience/read_aloud.md`: the feature, the slot and its states, the native player, the spoken text rules, the speech pieces and the stitched audio, the voice choice, and the decisions.
- `documentation/platform/speech_provider.md`: the OpenAI seam, the key, the connection test, the request, the constants.
- `documentation/INDEX.md`, `documentation/experience/application_flow.md` (Conversation, Appearance, Technical config), `documentation/platform/data_and_storage.md` (the key entry, the voice field, the backup exclusion), `documentation/platform/internationalisation.md` (the vocabulary of the new strings), `documentation/roadmap_and_milestones.md` (the milestone recorded as built).
- The German and Spanish strings reviewed by the user.
- Test reconciliation, the full suite, the production build, `Status.md`.

Done when the full suite and the build are green and the user has run the whole feature once more on the deployed site.

## Later, not in this task

- Hints beside the voices, such as which voices suit German, once the listening has settled.
- Playback controls of our own, should the native player ever fall short.
- Keeping audio for a turn.
- Otis knowing that a reply may be read aloud.
- Any handling of mixed-language text or accents.
- Custom voices, which OpenAI restricts to selected partners.

## Risks

- The endpoint's token count is its own and is never predicted; the halving finds the fit at about one second per level.
- The player appears after the whole spoken text's generation when it fits one request, about ten milliseconds per character, so a long reply waits for the better part of a minute. Accepted: quality before speed, and the generating state makes the wait visible. The seam between pieces is a short change in loudness, judged as no issue in the experiments.
- Every piece of a reading is requested at once; a very long reply issues many requests in parallel, and a rate-limit response fails the reading with the line.
- The newer snapshot may follow the tone prompt worse than the older one. The constant pins the snapshot the experiments chose.
- A key typed into the OpenAI field at first startup and not tested is lost when the Anthropic test navigates away. Accepted: the key can be entered from Configuration at any time.
- A reading and the leave-page confirmation during a wait are separate; a reading is never a reason to hold the page.
- Multi-tab and similar edge cases are ignored.
