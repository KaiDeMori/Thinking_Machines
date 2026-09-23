# Roadmap and milestones

Future work only: the ordering of what's next, and the one place `[OPEN]` markers appear. What's already built is documented in its own file, never restated here — start at `INDEX.md` to find it. The real source of truth for what exists is always the code itself. The forward milestones are an ordering of confidence and dependency, re-orderable as we learn — there are no dates.

## Build principle

Two foundations meet at the prompt assembler: the technical spine (static client, the Anthropic call seam, the assembler, storage, the experience layer — ordinary engineering) and the authored persona (character, realms, intents — craft, not engineering, and not measurable). The persona is judged only by a real human using the app, never by an eval or by reading transcripts. Persona authoring and translation are continuous craft, threaded through everything, never gated milestone steps.

## Milestone discipline

Small, coherent milestones. A milestone does its steps and closes with a test-reconciliation step that restores green and re-asserts the intended behaviour. Architecture checks live at milestone boundaries — each closes the milestone behind it and opens the one ahead. Tests are never a gate during restructuring; `tsc` and `build` are the safety net meanwhile.

### M-Tester — the first tester release

The build is deployed and publicly reachable, and external testers use it daily. They judge Otis by how it genuinely behaves — never by a bug or a half-finished interface.
The tester log export (copy and save to file) and the chat rendering fixes (emoji font, HTML passthrough, wrapped code blocks, structured error detail, math rendering) are built — `platform/technology.md`, Diagnostics log, Markdown rendering, and Fonts. Backup and restore is built — `platform/data_and_storage.md`. The conversation history is built — `experience/conversation_history.md`. The shelf is cut to the blank screen and the cloud worlds; the other visuals are parked (`experience/thinking_time.md`).

## Current Milestone

### Meeting polish — the meet-Otis step

Closes the open defects in the meeting (`src/pages/onboarding/meet_otis_step.ts`). Its constraints are the decided rules, and each one is a step below. The vocabulary comes first, then the steps, which are independent; test reconciliation closes the milestone. The analysis behind them is `Tasks/meeting_polish.md`.

Three steps change the turn submission in `meet_otis_step.ts` together and are planned and built as one plan: "Send is disabled on whitespace alone", "The rather-not-say offer is spent at the first Send", and "The meeting gates Home".

`meeting_without_resume`, which the steps below refer to by name, is built and documented in `onboarding/meet_otis.md`. The atomic meeting turn, under which a failed turn leaves no trace, is built and documented in `platform/data_and_storage.md`, The atomic meeting turn.

#### The state `wrapped_awaiting_continue`

The span between the wrap committing and the person leaving the page. It opens when `commit_meeting_turn` writes the closing turn and the `wrapped` flag in one transaction. It closes when the person takes the forward step to Home. Inside it the meeting is over in storage while the page stays mounted: the composer is gone, the closing reply is the rendered text, and the forward step is the only action.

Three rules below turn on this boundary rather than on the person leaving:

- `meeting_without_resume` discards an unwrapped meeting only, so a meeting in this state survives every later load.
- The Home gate opens when the state opens; the person passes it by taking the forward step.
- The unload guard ends when the state opens. A reload inside the state restarts nothing, so a guard still active there would warn about a restart that does not happen.

#### Send is disabled on whitespace alone

One rule for both Sends: the meeting's (`src/pages/onboarding/meet_otis_step.ts`) and the prompt box's (`src/pages/prompt_box.ts`), which Conversation start and the Conversation compose. The send button is disabled while the textarea holds nothing but whitespace, and the guard reads the trimmed value as the person types. The empty-Send branch goes from both click handlers.

A programmatic write to the textarea's value fires no `input` event, so the disabled state also follows every such write and every write to the send button's `disabled`:

- The meeting: the restore of `text_at_send` in the `finally` of `submit_new_turn`, and `set_in_flight`, which writes `send_button.disabled`.
- The prompt box: the unsent-prompt restore at construction, `clear_input`, and the `finally` of `handle_send`, which enables the send button.

The submit shortcut skips a disabled send button (`handle_keydown` in `src/input_shortcuts.ts`), so the disabled state covers both routes to Send.

`text.prompt_box.type_something_first` leaves the string contract (`src/localisation/UI_strings_contract.ts`) and the three catalogs. The two empty-Send branches are its only readers.

#### The rather-not-say offer is spent at the first Send

The offer is one-way: the person either takes it as their first move or speaks instead. Remove `rather_not_say_button` from the DOM in the send button's click handler, on the Send that starts a turn: after the handler's `turn_in_flight` guard and directly before `submit_new_turn` runs, so a Send the handler rejects spends nothing. Its listener goes with the element, so nothing is left to guard.

Removal at the click, not after the turn commits: a failed first turn leaves `turns` empty, which would restore any button whose visibility reads the turn count.

Both `hidden` assignments go with it. `set_in_flight` recomputing `rather_not_say_button.hidden = turns.length > 0` is what returns the button after a failed first turn. The construction-time assignment is redundant under `meeting_without_resume`, because the discard leaves `turns` empty at load and a wrapped meeting hides the whole composer.

`disabled` has one meaning on this page: a control that returns. It covers Send and the rather-not-say button during the in-flight span, and Send while the textarea holds whitespace alone. Removal is the one-way state.

A failed first Send leaves the offer spent. The page shows the opening question again without the button, the typed message returns to the textarea, and a reload restarts the meeting at the opening together with the offer. `onboarding/meet_otis.md`, The meeting, states this behaviour plainly, in place of "it hides once the meeting holds a stored turn". The judgement on it is the `[OPEN]` item below.

#### The meeting gates Home

The wrap is the only route forward: the forward step shows only once the meeting is wrapped (`continue_button.hidden = !wrapped`).

The person's own "I'd rather not say at the moment" waits on Otis's reply. The rather-not-say turn runs as a full turn with its tools, so Otis can set down its first sense of the person, including that they chose not to say, through `person_information_write`. After `reply_ready`, the page closes the meeting whether or not Otis called `end_meeting` (`closes_meeting` in `submit_new_turn`). A failed rather-not-say turn stores nothing and leaves the button in place, like any failed turn.

Otis is told that the meeting closes with its reply, rather than left to recognise the no. The model receives the button's label as the user message, in the interface language, and `wraps` does not reach it; Otis can identify the no only from the label's wording, and a person who types the same words is indistinguishable from the button.

On the rather-not-say turn only, the new user message carries a second text block after the label, the meeting note:

`<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>`

- The two sentences are persona prose, used verbatim. They live in their own file under `otis/onboarding/`, English only like the script, and are never translated and never shown to the person.
- The `<meeting_note>` tag is technical and added by the code. It marks the block as not the person's words, because `otis/chat_legend.md` tells Otis the person's messages are their own. The block does not quote the label, which is the message's first block.
- A typed message never carries the meeting note.
- The meeting note travels in the turn's stored `messages`, so the transcript records what Otis was told. No stored shape changes: `validate_stored_meeting_turn` checks `messages` only as an array, and user messages with block-array content occur in every turn that calls a tool.

#### A confirmed-invalid API key is removed

Discriminate a rejected API key from a valid API key denied a model, a region, or an organisation — `classify_http_status` buckets 401 and 403 into one arm — and clear the stored entry rather than writing an empty string, so the next load routes to `technical_config`. `request_unreachable` and `provider_transient` never clear the API key.

#### Cost is not a concern

A repeated request is not a defect on its own. No implementation.

#### A second tab is out of scope

Nothing reachable only with a second tab open counts as a defect. No implementation.

#### Battery death, crashes, and power loss are out of scope

No implementation.

#### The unload guard covers the meeting

`begin_unload_guard` is called from `set_in_flight`, so it guards a single turn. Widen the guarded span to run from the opening until `wrapped_awaiting_continue` opens, and state the consequence in the warning — reloading restarts the meeting at the opening. The guard ends at the wrap rather than at the forward step, so it never warns about a restart that cannot happen.

#### The meeting always has an API key

`determine_initial_route` routes an absent API key to `technical_config` ahead of the onboarding resume, so a load cannot enter the meeting without one. No implementation; the router's test is what the confirmed-invalid API key step has to keep true.

#### Test reconciliation

Restore green and re-assert the intended behaviour.

## Open

- [OPEN] Whether the rather-not-say offer survives a failed first Send. Under "The rather-not-say offer is spent at the first Send", a failed first Send leaves the offer spent, and only a reload, which restarts the meeting at the opening, brings it back. Accepted for this milestone; not the intended end state.
