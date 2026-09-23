# Meeting polish

The meet-Otis step (`src/pages/onboarding/meet_otis_step.ts`) has no open defect: the meeting runs in one go, a failed turn leaves no trace, Home is reachable only through the wrap, and the unload guard warns for the whole meeting. On every request that uses the stored API key, a confirmed-invalid API key is removed, and the app asks for an API key on `technical_config`.

## Vocabulary

- Confirmed-invalid API key — the stored API key once a request made with it has returned HTTP 401, as opposed to the `access_rejected` arm, which also covers HTTP 403.

## Facts

- The analysis of the meeting's defects, with the rule decided for each, is `Tasks/meeting_polish.md`.
- `determine_initial_route` (`src/initial_route.ts`) routes to `technical_config` when `read_stored_api_key()` returns `null`, before it reads the onboarding resume step. A load therefore never enters the meeting without an API key.
- `classify_http_status` (`src/anthropic/model_response_outcome.ts`) maps both 401 and 403 to `access_rejected`.
- `clear_stored_api_key` (`src/storage/technical_config_storage.ts`) removes the stored entry, and no code in `src/` calls it.
- Anthropic documents HTTP 401 `authentication_error` as an API key that is malformed, revoked, or expired, and HTTP 403 `permission_error` as an API key without permission for the requested resource ([Claude API errors](https://platform.claude.com/docs/en/api/errors)).
- `interpret_connection_failure` (`src/anthropic/connection_outcome.ts`) maps HTTP 401 on the connection test to `invalid_api_key`.
- Three catch sites receive every failed request that uses the stored API key, apart from the connection test and the console helpers under `src/dev/`:
  - `request_otis_reply` (`src/anthropic/anthropic_client_seam.ts`), for the thinking-visual side-calls through `request_side_call`.
  - The message creator inside `run_otis_tool_turn` (`src/anthropic/anthropic_client_seam.ts`), for the meeting turn and the conversation turn through `run_otis_turn`.
  - `call_model` (`src/anthropic/call_model.ts`), for the sort proposal and the ruse_generator.
- The meeting turn (`submit_new_turn`) and the conversation turn (`src/pages/prompt_box.ts`) read the stored API key once at Send and use it for every request of the turn, the ruse_generator included (`ruse_generator_tool_bundle`). `request_side_call` and `request_proposal_for` (`src/conversation_history/sort_conversation_flow.ts`) read it at each call.
- `render_route` (`src/app_router.ts`) has no page teardown: it mounts the route's fixed actions and replaces the mount point's children.
- An active thinking visual holds document-level state until `deactivate` (`src/thinking_visuals/thinking_visual_overlay.ts`): `overflow: hidden` on the document root, the `thinkingVisualActive` data attribute that hides the fixed actions, and a document `keydown` listener. The conversation page deactivates the overlay on a failed turn and keeps it active in its rest state (`finish`) on a ready turn.
- The sort dialog is appended to `document.body` and opened with `showModal` (`src/conversation_history/sort_conversation_dialog.ts`). Escape, a backdrop click, and Cancel close it through one teardown path.
- `follow_registered_turn` (`src/pages/conversation_page.ts`) renders a failed turn and drops its registration at once (`dismiss_conversation_turn_failure`), so a failure the page has shown does not show again on return.
- `render_technical_config_page` (`src/pages/technical_config_page.ts`) renders the API key input with `type = "password"`. `is_well_formed_anthropic_api_key` (`src/anthropic/api_key_format.ts`) keeps `Test` disabled for anything other than `sk-ant-api03-` followed by 95 characters.
- With no stored API key, `render_technical_config_page` runs in first-startup mode (`is_first_startup`): after a successful test it calls `preload_then_enter(navigate, determine_initial_route())`.
- `home_action_for` and `configuration_action_for` (`src/ui/fixed_actions.ts`) show Home and Configuration on `technical_config` whenever a current user exists, whether or not an API key is stored.
- `render_onboarding_step` (`src/pages/onboarding/onboarding.ts`) saves the onboarding resume step for `visual_representation`, `welcome`, and `meet_otis`, and only the meeting's forward step calls `clear_onboarding_resume_step`.

## Decisions

- `discard_unwrapped_meeting` discards an unwrapped meeting only, so a meeting whose `wrapped` flag is set survives every later load.
- The Home gate opens when `commit_meeting_turn` sets `wrapped`, together with the closing turn in one transaction. The person passes it by taking the forward step.
- Cost is not a concern. A repeated request is not a defect on its own.
- Accepted: a failed first Send leaves the rather-not-say offer spent; only a reload, which restarts the meeting at the opening, brings it back (`documentation/onboarding/meet_otis.md`, The meeting).

## Open decisions

- [OPEN] Whether the rather-not-say offer survives a failed first Send. Blocks: no step of this milestone. Options: the offer returns after a failed first Send; the offer is spent at the first Send.

## Out of scope

- Anything reachable only with a second tab open. It does not count as a defect.
- Battery death, crashes, and power loss.

## Steps

### The meeting runs in one go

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

State: `built`. Plan: `Tasks/confirmed_invalid_API_key_is_removed.md`.

On every request that uses the stored API key, a confirmed-invalid API key is removed from storage, a native dialog tells the person, and the app asks for an API key on `technical_config`. Documented in `documentation/platform/model_providers.md`, API key and cost; the navigation in `documentation/experience/application_flow.md`, Fixed actions and inline controls and Conversation; the meeting in `documentation/onboarding/meet_otis.md`, The meeting runs in one go.

- A confirmed-invalid API key is discriminated from a valid API key that is denied a model, a region, or an organisation: only HTTP 401 counts, the rule `interpret_connection_failure` applies to the connection test. One HTTP 401 is the confirmation; no further request checks it.
- HTTP 403, `request_unreachable`, `provider_transient`, and `request_invalid` never clear the API key. The `access_rejected` arm and its notice stay as they are.
- The removal covers every request that uses the stored API key: the meeting turn, the conversation turn, the thinking-visual side-calls, the sort proposal, and the ruse_generator. It lives in one function that the three catch sites call, so no request path is missed.
- The connection test stays as it is, because it tests the API key input, not the stored API key: the input keeps its value, `invalid_key` names the failure, and nothing is stored or removed.
- The console helpers under `src/dev/` stay outside the removal, because a command someone typed must not replace the running application.
- The stored entry is removed with `clear_stored_api_key`, never overwritten with an empty string, and only while it still holds the API key the failed request was made with. A side-call and a turn that both receive HTTP 401 therefore remove it once.
- The removal shows one native `alert` in the interface language, from the three catalogs. The English text: "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page."
- Once its own handling of the request has finished, the page that made the request navigates to `technical_config` when no API key is stored. The navigation waits for that point because the unload guard, an active thinking visual, and the sort dialog hold state that `render_route` does not release:
  - The meet-Otis page, after `submit_new_turn` has settled.
  - The conversation page, after `follow_registered_turn` has rendered the settled turn, with the thinking visual deactivated in the failed and in the ready case.
  - The conversation page, after the sort dialog has closed. A proposal whose request removed the API key closes the dialog.
- After a successful test on `technical_config`, `determine_initial_route` brings the person back: the meeting restarts at the opening, and a conversation reopens with its unsent prompt in the prompt box. Accepted: the message typed into the meeting is lost with the navigation.
- `technical_config` shows Home and Configuration only for a current user who has finished onboarding, that is, with no onboarding resume step saved, so the meeting's Home gate holds while no API key is stored. A person past onboarding keeps Home and Configuration without an API key, and with them their conversations and Backup and restore.
- Accepted: a request that receives HTTP 401 while no page owns it, such as a conversation turn the person left through Home, shows the alert on the current page, and no navigation follows. `Configuration → Technical Configuration` and the next load both lead to `technical_config`.
- The API key input is a plain text field with `spellcheck` off, because a masked field hides a wrong API key from the person, and Chrome's Enhanced Spell Check and Edge's Microsoft Editor send the content of text fields to their servers.
- `documentation/Otis_Manual.md` describes the removal in First startup and in When something fails, so Otis can explain it when asked.
- `determine_initial_route` keeps routing an absent API key to `technical_config` ahead of the onboarding resume, and its test stays green.
- Boundary with "The unload guard covers the meeting": the meeting-wide guard belongs to that step. This step navigates from the meet-Otis page after the per-turn guard has ended in `set_in_flight`.

### The unload guard covers the meeting

State: `built`. Plan: none.

The unload guard runs from the opening until `commit_meeting_turn` sets `wrapped`. Documented in `documentation/onboarding/meet_otis.md`, The meeting runs in one go; the restart for Otis in `documentation/Otis_Manual.md`, Onboarding.

- The guard begins once the meet-Otis page has loaded an unwrapped meeting. It ends when `commit_meeting_turn` sets `wrapped`, not at the forward step, because a reload of a wrapped meeting restarts nothing, and a guard still active there would warn about a restart that does not happen.
- The meeting-wide guard replaces the per-turn guard in `set_in_flight`.
- The warning is the browser's own leave-site dialog. Browsers ignore custom text in it. The consequence, that a reload restarts the meeting at the opening, is stated in `documentation/Otis_Manual.md`, section Onboarding, and not on the meet-Otis page: the meeting is no place to warn about a failure the person may never meet.
- After a failed load no guard begins: the page shows the error, and a reload is the retry.
- A turn that ends with the page detached ends the guard: a halt notice has replaced the application, and a reload from the notice asks nothing.
- Boundary with "A confirmed-invalid API key is removed": the guard ends before the meet-Otis page navigates to `technical_config`.

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone. The built steps brought their own tests.
