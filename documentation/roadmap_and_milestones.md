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

Closes the open defects in the meeting (`src/pages/onboarding/meet_otis_step.ts`). Its constraints are the decided rules, and each one is a step below. The vocabulary comes first, then the steps, which are independent; test reconciliation closes the milestone. The analysis behind them, including the questions still under decision, is `Tasks/meeting_polish.md`.

#### The state `wrapped_awaiting_continue`

The span between the wrap committing and the person leaving the page. It opens when `store_meeting_reply` writes the closing reply and the `wrapped` flag in one transaction. It closes when the person takes the forward step to Home. Inside it the meeting is over in storage while the page stays mounted: the composer is gone, the closing reply is the rendered text, and the forward step is the only action.

Three rules below turn on this boundary rather than on the person leaving:

- `meeting_without_resume` discards an unwrapped meeting only, so a meeting in this state survives every later load.
- The Home gate opens when the state opens; the person passes it by taking the forward step.
- The unload guard ends when the state opens. A reload inside the state restarts nothing, so a guard still active there would warn about a restart that does not happen.

#### The meeting runs in one go

`meeting_without_resume` names the rule the steps below refer to: the meeting has no resume. On load, before anything renders, discard a stored meeting that is not wrapped. An interruption of any kind restarts at the opening.

The discard covers everything the abandoned run wrote, because the person is not yet established: the meeting record in `meetings_store_name` under the key prefix of the user, the person information in `person_information_store_name`, and the notebook in `notebooks_store_name`, both under the user's key. One transaction, so no partial reset survives. `src/storage/user_database_deletion.ts` deletes these three stores by the same keys and is the pattern to mirror.

The boundary is clean. Outside Otis's own tools the only writer of the person information is the meeting's own empty creation, the notebook is written only by `notebook_tools`, and a person who has not wrapped the meeting has never reached Home, so nothing else of theirs is in those stores.

`meet_otis` stays in `resumable_onboarding_steps`: the step is resumable, the meeting is not. A load lands on the step, the discard fires, and the meeting begins again at the opening.

#### A failed turn leaves no trace

A turn that reaches no stored reply — an absent key, an outcome other than `reply_ready`, or a throw — has its record removed from the meeting. A turn the person typed returns its text to the textarea, and they send again as an ordinary new turn. Only a reload restarts the meeting.

A failed rather-not-say turn returns nothing to the textarea, because its text is the button's own label rather than something the person wrote. The textarea stays empty and the offer stays available, which is correct: the decision to stop never took effect.

This needs a turn removal in `src/storage/meeting_store.ts` beside `append_meeting_turn`, built on the same `mutate_meeting`. A removal that itself fails reports the error and leaves the record, which `meeting_without_resume` discards on the next load.

No pending turn then survives a turn's completion, so `trailing_pending_turn` and both of its call sites go, and with them the retry that an empty Send performed.

#### Send is disabled on whitespace alone

The send button stays disabled while the textarea holds nothing but whitespace, and the guard reads the trimmed value as the person types. The empty-Send branch goes with it.

`text.prompt_box.type_something_first` stays in the string contract — `src/pages/prompt_box.ts` still shows it — but the meeting no longer reaches it.

#### The rather-not-say offer is spent at the first Send

The offer is one-way: the person either takes it as their first move or speaks instead. Remove `rather_not_say_button` from the DOM in the send button's click handler, before `submit_new_turn` runs. Its listener goes with the element, so nothing is left to guard.

Removal at the click, not after `append_meeting_turn` commits: the append-failure path pops the turn, which would restore any button whose visibility reads the turn count.

Both `hidden` assignments go with it. `set_in_flight` recomputing `rather_not_say_button.hidden = turns.length > 0` is what would otherwise return the button whenever the failed-turn step removes a record. The construction-time assignment is redundant under `meeting_without_resume`, because the discard leaves `turns` empty at load and a wrapped meeting hides the whole composer.

`disabled` keeps its single meaning on this page: the in-flight span, where a control genuinely returns.

#### The meeting gates Home

Keep the wrap as the only route forward, and settle whether the person's own "I'd rather not say at the moment" completes the meeting by itself or still waits on a reply.

#### A confirmed-invalid key is removed

Discriminate a rejected key from a valid key denied a model, a region, or an organisation — `classify_http_status` buckets 401 and 403 into one arm — and clear the stored entry rather than writing an empty string, so the next load routes to `technical_config`. `request_unreachable` and `provider_transient` never clear the key.

#### Cost is not a concern

A repeated request is not a defect on its own. No implementation.

#### A second tab is out of scope

Nothing reachable only with a second tab open counts as a defect. No implementation.

#### `store_meeting_reply` raising is out of scope

It is reachable only through a second tab. No implementation.

#### Battery death, crashes, and power loss are out of scope

No implementation.

#### The unload guard covers the meeting

`begin_unload_guard` is called from `set_in_flight`, so it guards a single turn. Widen the guarded span to run from the opening until `wrapped_awaiting_continue` opens, and state the consequence in the warning — reloading restarts the meeting at the opening. The guard ends at the wrap rather than at the forward step, so it never warns about a restart that cannot happen.

#### Rather-not-say with a pending turn is a dead branch

`rather_not_say_button.hidden = turns.length > 0`, so a pending turn cannot reach the handler. Remove the branch. This is a second, independent reason for a removal the failed-turn step already covers, not a further edit.

#### The meeting always has a key

`determine_initial_route` routes an absent key to `technical_config` ahead of the onboarding resume, so a load cannot enter the meeting without one. No implementation; the router's test is what the confirmed-invalid-key step has to keep true.

#### Test reconciliation

Restore green and re-assert the intended behaviour.

## Open

None.
