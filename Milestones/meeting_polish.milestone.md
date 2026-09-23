# Meeting polish

The meet-Otis step (`src/pages/onboarding/meet_otis_step.ts`) has no open defect: the meeting runs in one go, a failed turn leaves no trace, Home is reachable only through the wrap, a rejected API key sends the next load to `technical_config`, and the unload guard warns for the whole meeting.

## Vocabulary

- The state `wrapped_awaiting_continue` — the span from the commit that writes the closing turn and the `wrapped` flag in one transaction (`commit_meeting_turn`) until the person takes the forward step to Home. Inside it, the meeting is over in storage while the page stays mounted: the composer is gone, the closing reply is the rendered text, and the forward step is the only action.

## Facts

- The analysis of the meeting's defects, with the rule decided for each, is `Tasks/meeting_polish.md`.
- `determine_initial_route` (`src/initial_route.ts`) routes to `technical_config` when `read_stored_api_key()` returns `null`, before it reads the onboarding resume step. A load therefore never enters the meeting without an API key.
- `classify_http_status` (`src/anthropic/model_response_outcome.ts`) maps both 401 and 403 to `access_rejected`.
- `clear_stored_api_key` (`src/storage/technical_config_storage.ts`) removes the stored entry, and no code in `src/` calls it.
- `set_in_flight` (`src/pages/onboarding/meet_otis_step.ts`) calls `begin_unload_guard` and `end_unload_guard`, so the unload guard covers a single turn.

## Decisions

- `meeting_without_resume` discards an unwrapped meeting only, so a meeting in `wrapped_awaiting_continue` survives every later load.
- The Home gate opens when `wrapped_awaiting_continue` opens. The person passes it by taking the forward step.
- Cost is not a concern. A repeated request is not a defect on its own.

## Open decisions

- [OPEN] Whether the rather-not-say offer survives a failed first Send. A failed first Send leaves the offer spent, and only a reload, which restarts the meeting at the opening, brings it back (`documentation/onboarding/meet_otis.md`, The meeting). Accepted for this milestone; not the intended end state.

## Out of scope

- Anything reachable only with a second tab open. It does not count as a defect.
- Battery death, crashes, and power loss.

## Steps

### `meeting_without_resume`

State: `built`. Plan: none.

The meeting runs in one go: an interrupted meeting starts again at the opening. Documented in `documentation/onboarding/meet_otis.md`, The meeting runs in one go.

### A failed turn leaves no trace

State: `built`. Plan: `Tasks/failed_turn_leaves_no_trace.md`.

A meeting turn is binary: either it ends in `reply_ready` and everything it wrote lands in one transaction, or nothing is stored. Documented in `documentation/platform/data_and_storage.md`, The atomic meeting turn.

### Send is disabled on whitespace alone

State: `built`. Plan: `Tasks/meeting_send_and_rather_not_say.md`.

Send is disabled while the textarea holds nothing but whitespace, in the meeting and in the prompt box. Documented in `documentation/onboarding/meet_otis.md`, The meeting.

### The rather-not-say offer is spent at the first Send

State: `built`. Plan: `Tasks/meeting_send_and_rather_not_say.md`.

The Send that starts a turn removes the rather-not-say button from the page. Documented in `documentation/onboarding/meet_otis.md`, The meeting.

### The meeting gates Home

State: `built`. Plan: `Tasks/meeting_send_and_rather_not_say.md`.

The person reaches Home only through the forward step, which shows once the meeting is wrapped. The rather-not-say turn carries the meeting note, which tells Otis that its reply closes the meeting. Documented in `documentation/onboarding/meet_otis.md`, The meeting and The close.

### A confirmed-invalid API key is removed

State: `open`. Plan: none.

A rejected API key is removed from storage, so the next load routes to `technical_config`.

- A rejected API key is discriminated from a valid API key that is denied a model, a region, or an organisation.
- The stored entry is cleared, never overwritten with an empty string.
- `request_unreachable` and `provider_transient` never clear the API key.
- `determine_initial_route` keeps routing an absent API key to `technical_config` ahead of the onboarding resume, and its test stays green.

### The unload guard covers the meeting

State: `open`. Plan: none.

The unload guard runs from the opening until `wrapped_awaiting_continue` opens.

- The warning states the consequence: reloading restarts the meeting at the opening.
- The guard ends when `wrapped_awaiting_continue` opens, not at the forward step, because a reload inside that state restarts nothing, and a guard still active there would warn about a restart that does not happen.

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone. The built steps brought their own tests.
