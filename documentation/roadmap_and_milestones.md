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

Closes the open defects in the meeting (`src/pages/onboarding/meet_otis_step.ts`). Its constraints are the decided rules, and each one is a step below; the steps are independent, and test reconciliation closes the milestone. The analysis behind them, including the questions still under decision, is `Tasks/meeting_polish.md`.

#### The meeting runs in one go

Remove resume from the meeting: on load, discard a stored meeting record that is not wrapped, before anything renders. An interruption of any kind restarts at the opening.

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

`begin_unload_guard` is called from `set_in_flight`, so it guards a single turn; widen the guarded span to the whole meeting, and state the consequence in the warning — reloading restarts the meeting at the opening.

#### Rather-not-say with a pending turn is a dead branch

`rather_not_say_button.hidden = turns.length > 0`, so a pending turn cannot reach the handler. Remove the branch.

#### The meeting always has a key

`determine_initial_route` routes an absent key to `technical_config` ahead of the onboarding resume, so a load cannot enter the meeting without one. No implementation; the router's test is what the confirmed-invalid-key step has to keep true.

#### Test reconciliation

Restore green and re-assert the intended behaviour.

## Open

None.
