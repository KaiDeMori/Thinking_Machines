# A confirmed-invalid API key is removed

The specification is the step "A confirmed-invalid API key is removed" in `Milestones/meeting_polish.milestone.md`, read together with that file's chapters Vocabulary, Facts, Decisions, and Out of scope. Its decisions are closed. This plan implements them.

## Design

### The removal function

A new module `src/anthropic/confirmed_invalid_API_key.ts` exports one function:

```ts
export function remove_confirmed_invalid_API_key(API_key: string, caught_error: unknown): void
```

- New identifiers follow the naming standard, in which `API` keeps its case. The existing identifiers that spell it `api_key` (`read_stored_api_key`, `clear_stored_api_key`, the `api_key` parameters of the catch sites) keep their names.
- `API_key` is the API key the failed request was made with. `caught_error` is the value the catch site caught.
- The HTTP 401 test: the function returns without an effect unless `caught_error instanceof Anthropic.APIError` and `caught_error.status === 401`. HTTP 403, a missing HTTP status (`request_unreachable`), and every other HTTP status (`provider_transient`, `request_invalid`) fail the test. This is the rule `interpret_connection_failure` applies to the connection test. `Anthropic` is the default import from `@anthropic-ai/sdk`, as in `src/anthropic/anthropic_client_seam.ts`.
- The comparison with the stored entry: the function returns without an effect unless `read_stored_api_key() === API_key`. A second HTTP 401 for the same API key therefore finds no stored entry, or a different one, and does nothing. A side-call and a turn that both receive HTTP 401 remove the entry once and show one alert.
- The removal: `clear_stored_api_key()`. The entry is never overwritten with an empty string.
- The alert: after the removal, `window.alert(current_UI_strings().technical_config.API_key_removed_alert)`. The text comes from the catalog of the effective current user's interface language.
- The order is fixed: HTTP 401 test, comparison, removal, alert. The alert blocks, and the entry is already gone while it is shown.
- The module imports only `@anthropic-ai/sdk`, `src/storage/technical_config_storage.ts`, and `src/localisation/current_UI_strings.ts`. It does not import `src/anthropic/anthropic_client_seam.ts`, so the seam can import it without an import cycle.
- The function carries this comment, verbatim, on one line above it: `// Only HTTP 401 marks the API key itself as invalid; HTTP 403 is a valid API key denied a resource. The entry is removed only while it still holds the API key the request was made with, so concurrent failures of one API key remove it once and alert once.`

### The three catch sites

Each catch site calls `remove_confirmed_invalid_API_key(api_key, caught_error)` right after its `log_model_error` call and before it returns or rethrows. The outcome each site returns does not change.

- `request_otis_reply` (`src/anthropic/anthropic_client_seam.ts`): in its `catch`, with its own `api_key` parameter. It still returns the `classify_request_failure` outcome. This covers the thinking-visual side-calls through `request_side_call`.
- The message creator `create_and_log_message` inside `run_otis_tool_turn` (`src/anthropic/anthropic_client_seam.ts`): in its `catch`, with the `api_key` parameter of `run_otis_tool_turn`. It still increments `round` and rethrows, so `drive_tool_loop` still resolves the failure through `classify_request_failure`. This covers the meeting turn and the conversation turn through `run_otis_turn`.
- `call_model` (`src/anthropic/call_model.ts`): in its `catch`, with its own `api_key` parameter. It still returns `request_failed` with the `describe_request_failure` detail. This covers the sort proposal and the ruse_generator.

`verify_api_key_connection` and `fetch_available_models` are not catch sites of the removal. The connection test and the console helpers under `src/dev/` therefore never remove the stored API key.

### Detection on the page

A new module `src/pages/API_key_entry.ts` exports one predicate:

```ts
export function API_key_entry_needed(page_element: HTMLElement): boolean
```

It returns `page_element.isConnected && read_stored_api_key() === null`. `page_element` is an element the page appended to its mount point. `render_route` replaces the mount point's children on every navigation, so `isConnected` is `false` once the person has left the page. The predicate reads storage, not the outcome of the request, so it also holds when another request removed the API key.

The page calls it once its own handling of the request has finished, and navigates with `navigate({ name: "technical_config" })` when it returns `true`. The wait lets the unload guard, an active thinking visual, and the sort dialog release their state first, because `render_route` releases none of it.

The predicate carries this comment, verbatim, on one line above it, and the call sites carry none: `// Asked once the page's own handling of a request has finished, because the unload guard, an active thinking visual, and the sort dialog hold state that render_route does not release. A page the person has left is detached from the document and never navigates.`

#### The meet-Otis page

In `submit_new_turn` (`src/pages/onboarding/meet_otis_step.ts`), the last statement of the `finally` block, after `set_in_flight(false)`, is:

```ts
if (API_key_entry_needed(page_heading)) navigate({ name: "technical_config" });
```

- `set_in_flight(false)` has ended the per-turn unload guard at that point.
- The typed message that `finally` restored to `prompt_input` is lost with the navigation. The milestone accepts this.
- The early return with `text.prompt_box.no_api_key` also passes through `finally`, so a Send with no stored API key also leads to `technical_config`. The meet-Otis page has no Configuration fixed action, so this is the only way on from there.
- After a successful test on `technical_config`, `determine_initial_route` returns the saved onboarding resume step `meet_otis`, and `discard_unwrapped_meeting` restarts the meeting at the opening.

#### The conversation page after a turn

In `follow_registered_turn` (`src/pages/conversation_page.ts`), after the `if`/`else` that renders the settled turn, add:

```ts
if (API_key_entry_needed(page_heading)) {
  thinking_visual_overlay.deactivate();
  navigate({ name: "technical_config" });
}
```

- In the failed case, `render_waiting_area` has already deactivated the overlay and `dismiss_conversation_turn_failure` has dropped the registration. The extra `deactivate()` does nothing there, because `deactivate` returns early when no visual is active and the overlay is hidden.
- In the ready case, `render_waiting_area` has put an active visual into its rest state with `finish()`. The `deactivate()` removes the `overflow: hidden` lock, the `thinkingVisualActive` data attribute, and the document `keydown` listener before the navigation. The ready turn is stored as `ready_to_reveal` and shows its ready state when the person returns.
- A `follow_registered_turn` whose page the person has left finds `page_heading` disconnected and does not navigate. The alert has shown on whatever page is current. The milestone accepts this.
- After a successful test on `technical_config`, `determine_initial_route` returns `conversation`, because the navigation does not clear the active-conversation pointer. The conversation reopens with its unsent prompt in the prompt box.

#### The conversation page after the sort dialog

`handle_sort` (`src/pages/conversation_page.ts`) keeps its `try`/`finally` around `await run_sort_conversation_flow(active_conversation_id)`. After the `finally`, add:

```ts
if (API_key_entry_needed(page_heading)) navigate({ name: "technical_config" });
```

The check runs whether the flow returned `"sorted"` or `"cancelled"`. The sort dialog is removed from `document.body` by then.

### The sort flow closes the dialog

- `Sort_proposal_outcome` (`src/conversation_history/sort_proposal.ts`) does not change, because `request_sort_proposal` never produces the new state.
- `src/conversation_history/sort_conversation_dialog.ts` exports a new type, and `Sort_conversation_dialog_options.request_proposal` returns it: `export type Sort_dialog_proposal_outcome = Sort_proposal_outcome | { status: "API_key_removed" };`. The type carries this comment, verbatim, on one line above it: `// A proposal whose request removed the API key closes the dialog, because the page leaves for technical_config next.`
- `request_proposal_for` (`src/conversation_history/sort_conversation_flow.ts`) returns `Promise<Sort_dialog_proposal_outcome>`. It keeps its early return with `no_api_key_detail`. It awaits `request_sort_proposal` into a local `outcome`. When `read_stored_api_key()` then returns `null`, it returns `{ status: "API_key_removed" }`; otherwise it returns `outcome`.
- In `run_proposal` inside `open_sort_conversation_dialog`, right after the existing `if (settled) return;`, add: when `outcome.status === "API_key_removed"`, call `settle({ action: "cancel" })` and return. The existing `finally` skips `set_busy` and `focus` because `settled` is `true`. `settle` closes and removes the dialog through the existing teardown path.
- `run_sort_conversation_flow` then returns `"cancelled"`, and `handle_sort` navigates as described above.

### The Home and Configuration fixed actions on `technical_config`

In `src/ui/fixed_actions.ts`, a new private function decides both actions for `technical_config`:

```ts
function current_user_past_onboarding(): boolean {
  return read_current_user() !== null && read_onboarding_resume_step() === null;
}
```

The function carries this comment, verbatim, on one line above it: `// A person inside onboarding reaches Home only through the meeting's forward step, also while no API key is stored.`

- The `technical_config` case of `home_action_for` returns the Home action only when `current_user_past_onboarding()` is `true`, else `null`.
- The `technical_config` case of `configuration_action_for` returns the Configuration action only when `current_user_past_onboarding()` is `true`, else `null`.
- `read_onboarding_resume_step` is imported from `src/storage/session_state_store.ts`, which the module already imports `clear_active_conversation_pointer` from.
- A person inside the meeting has the resume step `meet_otis` saved, so the meeting's Home gate holds on `technical_config`. A person past onboarding keeps Home and Configuration without an API key, and with them their conversations and Backup and restore.

### The API key input

In `render_technical_config_page` (`src/pages/technical_config_page.ts`):

- `api_key_input.type = "text"` replaces `api_key_input.type = "password"`.
- A new line sets `api_key_input.spellcheck = false`.
- `autocomplete`, `size`, `placeholder`, the prefill from `read_stored_api_key()`, and the connection test stay as they are. After a removal the prefill is empty and `is_first_startup` is `true`.

### The new UI string

`src/localisation/UI_strings_contract.ts` gains `API_key_removed_alert: string;` in the `technical_config` group, after `invalid_key`. Each catalog gains the entry at the same place:

- `src/localisation/UI_strings_english.ts`: "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page."
- `src/localisation/UI_strings_deutsch.ts`: "Der API-Key ist ungültig. Das bedeutet, dass Anthropic diesen API-Key nicht mehr akzeptiert. Du kannst es auf der Seite Technische Konfiguration erneut mit deinem API-Key versuchen oder einen neuen eingeben."
- `src/localisation/UI_strings_espanol.ts`: "La clave de API no es válida. Esto significa que Anthropic ya no acepta esta clave. Puedes volver a probar tu clave o introducir una nueva en la página Configuración técnica."

Each text names the page by its catalog's `config_hub.technical_config` heading.

### What does not change

- `classify_http_status` and `classify_request_failure` (`src/anthropic/model_response_outcome.ts`): HTTP 401 and HTTP 403 both stay `access_rejected`. The `access_rejected` notice in `otis/system_notices.md` stays unchanged.
- `interpret_connection_failure`, `verify_api_key_connection`, `fetch_available_models`, and `describe_request_failure`, including its HTTP 401 text.
- The connection test in `render_technical_config_page`: the input keeps its value, `invalid_key` names the failure, and `write_stored_api_key` runs only after `connection_ok`. The `models_missing` alert keeps its inline English string.
- The console helpers under `src/dev/`.
- `determine_initial_route` (`src/initial_route.ts`): an absent API key routes to `technical_config` ahead of the onboarding resume.
- `render_route` and `create_navigate` (`src/app_router.ts`): no page teardown is added.
- The early return with `text.prompt_box.no_api_key` in `handle_send` (`src/pages/prompt_box.ts`) and in `submit_new_turn`, and the early return with `no_api_key_detail` in `request_proposal_for`.
- `run_conversation_turn`, `start_conversation_turn`, and `dismiss_conversation_turn_failure` (`src/otis/conversation_turn.ts`).
- `request_side_call` (`src/anthropic/side_call.ts`).
- `src/ui/unload_guard.ts`, the guard calls in `set_in_flight`, and the guard calls in `run_conversation_turn`.
- `discard_unwrapped_meeting`, `commit_meeting_turn`, `send_button_disabled`, and the rather-not-say button.

## Implementation steps

1. Add the UI string.
   - `src/localisation/UI_strings_contract.ts`: add `API_key_removed_alert: string;` to the `technical_config` group, after `invalid_key`.
   - `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, `src/localisation/UI_strings_espanol.ts`: add `API_key_removed_alert` with the text from The new UI string, after `invalid_key`.
2. Add the removal function and call it at the three catch sites.
   - New file `src/anthropic/confirmed_invalid_API_key.ts` with `remove_confirmed_invalid_API_key` and its comment, as described in The removal function.
   - `src/anthropic/anthropic_client_seam.ts`: import `remove_confirmed_invalid_API_key`. Call it in the `catch` of `request_otis_reply` and in the `catch` of `create_and_log_message` inside `run_otis_tool_turn`, each after `log_model_error`.
   - `src/anthropic/call_model.ts`: import `remove_confirmed_invalid_API_key` and call it in the `catch` of `call_model`, after `log_model_error`.
3. Navigate to `technical_config` after a turn.
   - New file `src/pages/API_key_entry.ts` with `API_key_entry_needed` and its comment, as described in Detection on the page.
   - `src/pages/onboarding/meet_otis_step.ts`: import `API_key_entry_needed` and add the check as the last statement of the `finally` block of `submit_new_turn`, after `set_in_flight(false)`.
   - `src/pages/conversation_page.ts`: import `API_key_entry_needed` and add the check, with `thinking_visual_overlay.deactivate()` before `navigate`, at the end of `follow_registered_turn`.
4. Close the sort dialog after a removal and navigate after it.
   - `src/conversation_history/sort_conversation_dialog.ts`: export `Sort_dialog_proposal_outcome` with its comment, make `Sort_conversation_dialog_options.request_proposal` return it, and in `run_proposal` settle with `{ action: "cancel" }` on `API_key_removed`, right after `if (settled) return;`.
   - `src/conversation_history/sort_conversation_flow.ts`: `request_proposal_for` returns `Promise<Sort_dialog_proposal_outcome>`, and returns `{ status: "API_key_removed" }` when `read_stored_api_key()` returns `null` after `request_sort_proposal` has settled.
   - `src/pages/conversation_page.ts`: in `handle_sort`, add the check after the `finally`.
5. Adjust `technical_config`.
   - `src/ui/fixed_actions.ts`: add `current_user_past_onboarding`, import `read_onboarding_resume_step`, and use the function in the `technical_config` cases of `home_action_for` and `configuration_action_for`.
   - `src/pages/technical_config_page.ts`: set `api_key_input.type = "text"` and `api_key_input.spellcheck = false`.

## Documentation

- `documentation/platform/model_providers.md`
  - The call seam
  - Response classification
  - API key and cost
- `documentation/platform/data_and_storage.md`
  - Unreadable stored data
  - The atomic meeting turn
- `documentation/experience/application_flow.md`
  - The whole journey
  - Pages and the router
  - Fixed actions and inline controls
  - Conversation
  - Sorting a conversation (under Conversation)
- `documentation/experience/conversation_history.md`
  - Sorting a conversation
- `documentation/onboarding/meet_otis.md`
  - The meeting
  - Composition and tools
  - The meeting runs in one go
- `documentation/Otis_Manual.md`
  - First startup
  - Technical Configuration
  - When something fails

## Asserted behaviours

### `remove_confirmed_invalid_API_key`

- With the stored API key `K` and an `Anthropic.APIError` with status 401, called with `K`: `read_stored_api_key()` returns `null`, and the localStorage key `thinking_machines.anthropic_api_key` is absent (`localStorage.getItem` returns `null`, not `""`).
- With the stored API key `K` and an `Anthropic.APIError` with status 401, called with `K`, for a current user whose language is English: `window.alert` is called exactly once, with "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page."
- The same call for a current user whose language is `deutsch`: `window.alert` is called once, with the German text from `UI_strings_deutsch.technical_config.API_key_removed_alert`.
- With the stored API key `K2` and an `Anthropic.APIError` with status 401, called with `K`: the stored API key stays `K2`, and `window.alert` is not called.
- With no stored API key and an `Anthropic.APIError` with status 401, called with `K`: `read_stored_api_key()` returns `null`, and `window.alert` is not called.
- With the stored API key `K` and an `Anthropic.APIError` with status 403, called with `K`: the stored API key stays `K`, and `window.alert` is not called.
- With the stored API key `K` and an `Anthropic.APIError` with status 429, 500, 400, or 404, called with `K`: the stored API key stays `K`, and `window.alert` is not called.
- With the stored API key `K` and an `Anthropic.APIError` without a status, called with `K`: the stored API key stays `K`, and `window.alert` is not called.
- With the stored API key `K` and a plain `TypeError`, called with `K`: the stored API key stays `K`, and `window.alert` is not called.
- Called twice in a row with `K` and a 401 error, with `K` stored before the first call: `window.alert` is called exactly once in total.

### The catch sites

- `request_otis_reply` whose SDK request throws a 401 `Anthropic.APIError`, with the stored API key equal to its `api_key`: it returns `status: "access_rejected"` with `http_status: 401`, and `read_stored_api_key()` returns `null`.
- `run_otis_tool_turn` whose SDK request throws a 401 `Anthropic.APIError` in the first round, with the stored API key equal to its `api_key`: it returns `status: "access_rejected"` with `http_status: 401`, and `read_stored_api_key()` returns `null`.
- `call_model` whose SDK request throws a 401 `Anthropic.APIError`, with the stored API key equal to its `api_key`: it returns `status: "request_failed"`, and `read_stored_api_key()` returns `null`.
- `call_model` whose SDK request throws a 403 `Anthropic.APIError`: it returns `status: "request_failed"`, and the stored API key is unchanged.
- `verify_api_key_connection` whose model listing throws a 401 `Anthropic.APIError`, with a stored API key equal to the tested one: it returns `status: "invalid_api_key"`, the stored API key is unchanged, and `window.alert` is not called.

### The meet-Otis page

- A meeting turn whose request receives HTTP 401, with the stored API key equal to the one read at Send: after the turn settles, `navigate` has been called once with `{ name: "technical_config" }`, and `window.alert` has been called once.
- A meeting turn whose request receives HTTP 403: `navigate` is not called with `{ name: "technical_config" }`, the stored API key is unchanged, and the typed message is back in the textarea.
- A Send on the meet-Otis page with no stored API key: `navigate` is called once with `{ name: "technical_config" }`.

### The conversation page

- A conversation turn whose request receives HTTP 401, followed by the mounted conversation page: after the turn settles, `navigate` has been called once with `{ name: "technical_config" }`.
- A conversation turn whose request receives HTTP 401 while a thinking visual is active on the page: after the navigation, `document.documentElement.dataset.thinkingVisualActive` is `undefined`, and `document.documentElement.style.overflow` is not `"hidden"`.
- A conversation turn whose request receives HTTP 401 after the mount point's children have been replaced (the person has left the page): `window.alert` is called once, `read_stored_api_key()` returns `null`, and the conversation page's `navigate` is not called with `{ name: "technical_config" }`.
- A conversation turn that fails with HTTP 403: the page shows the failed state, and `navigate` is not called with `{ name: "technical_config" }`.

### The sort flow

- A sort proposal whose `call_model` request receives HTTP 401, with the stored API key equal to the one `request_proposal_for` read: `run_sort_conversation_flow` resolves to `"cancelled"`, and `document.body` contains no `dialog.sort-conversation-dialog`.
- The same case started from the conversation page's Sort conversation action: after the flow resolves, `navigate` has been called once with `{ name: "technical_config" }`.
- A sort proposal whose request receives HTTP 403: the dialog stays open, its state line shows `sort_dialog.failure_line`, and the stored API key is unchanged.

### `technical_config`

- `render_technical_config_page`: the input `#anthropic_api_key_input` has `type` `"text"` and `spellcheck` `false`.
- `render_technical_config_page` with no stored API key: the input `#anthropic_api_key_input` has the value `""`.
- `mount_route_fixed_actions` for `{ name: "technical_config" }` with a current user whose saved onboarding resume step is `meet_otis`: the top-left and top-right slots are empty.
- `mount_route_fixed_actions` for `{ name: "technical_config" }` with a current user who has no saved onboarding resume step and no stored API key: the top-left slot holds a Home button, and the top-right slot holds a Configuration button.
- `mount_route_fixed_actions` for `{ name: "technical_config" }` with no current user: the top-left and top-right slots are empty.
- `determine_initial_route` with no stored API key and a saved onboarding resume step `meet_otis`: it returns `{ name: "technical_config" }`.

## Out of scope

- `meeting_without_resume` (built): `discard_unwrapped_meeting` restarts the meeting when the person returns from `technical_config`. It does not change.
- "A failed turn leaves no trace" (built): the binary meeting turn and `commit_meeting_turn` do not change.
- "Send is disabled on whitespace alone" (built): `send_button_disabled` does not change.
- "The rather-not-say offer is spent at the first Send" (built): it does not change.
- "The meeting gates Home" (built): the fixed actions on `technical_config` keep that gate while no API key is stored.
- "The unload guard covers the meeting" (open): the meeting-wide guard and its warning belong to that step. This step does not change `src/ui/unload_guard.ts` or the guard calls in `set_in_flight`.
- "Test reconciliation" (open): the milestone-wide test reconciliation belongs to that step. This step's own tests are written by a test-writer after the last implementation step.
