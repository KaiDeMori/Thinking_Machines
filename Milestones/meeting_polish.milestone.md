# Meeting polish

The meet-Otis step (`src/pages/onboarding/meet_otis_step.ts`) has no open defect: the meeting runs in one go, a failed turn leaves no trace, Home is reachable only through the wrap, and the unload guard warns for the whole meeting. On every request that uses the stored API key, a confirmed-invalid API key is removed, and the app asks for an API key on `technical_config`. There, the page explains a removed API key, and the API key input shows the whole key and names what is wrong with its content.

## Vocabulary

- Confirmed-invalid API key — the stored API key once a request made with it has returned HTTP 401, as opposed to the `access_rejected` arm, which also covers HTTP 403.
- API key removal flag, `API_key_removal_flag` — the localStorage entry that records that a confirmed-invalid API key was removed and that no API key has been stored since.
- Removal notice — the sentence under the API key input that tells the person that their previous API key was removed as a confirmed-invalid API key.
- Check message — the sentence under the API key input that names what is wrong with the input's content before `Test` runs.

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
- `write_stored_api_key` (`src/storage/technical_config_storage.ts`) has one caller: `run_connection_test`, after `connection_ok`.
- `persisted_state_transfer.ts` (`src/backup/`) backs up and restores every localStorage entry whose key starts with `thinking_machines.`, except the keys in `local_storage_keys_left_alone`.
- A backup restored on `technical_config` of a fresh install leaves users and no API key: the page offers the restore while no user exists (`render_technical_config_page`, `build_restore_backup_control`).
- `install_submit_shortcuts` (`src/input_shortcuts.ts`) clicks the nearest enabled `button[data-submit-shortcut]` on Enter without Shift in a single-line `input`, and on `Ctrl+Enter` in a `textarea`. When the button is disabled or missing, the handler leaves the key event untouched.
- The global rules for `textarea` and `input` in `src/styles/app.css` set `width: 100%`, and for `textarea` `min-height: 6.5rem` and `resize: vertical`.
- Every theme block in `src/styles/theme_tokens.css` defines `--color-danger`. `apply_current_user_font` sets `--font-mono` to the person's code font (`src/fonts/font_application.ts`).
- The `autofocus` attribute focuses only the first autofocus element of a document load, not an element that a page inserts later ([MDN, autofocus](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/autofocus)).
- API key formats, verified by the user from secret-scanner rules: an Anthropic standard API key starts with `sk-ant-api03-` and has 108 characters; every Anthropic API key starts with `sk-ant-`. An OpenAI API key starts with `sk-proj-`, `sk-svcacct-`, or `sk-admin-`, and its body contains the marker `T3BlbkFJ`.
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

### The API key page explains a removed API key

State: `built`. Plan: none.

After a confirmed-invalid API key was removed, `technical_config` shows the removal notice under the API key input until an API key is stored again. Documented in `documentation/platform/model_providers.md`, API key and cost; the flag in `documentation/platform/data_and_storage.md`, localStorage and sessionStorage, Unreadable stored data, and What the backup holds; for Otis in `documentation/Otis_Manual.md`, First startup.

- The removal notice is a new string in the three catalogs:
  - English: "The previous API key was invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one."
  - German: "Der vorherige API-Key war ungültig. Das bedeutet, dass Anthropic diesen API-Key nicht mehr akzeptiert. Du kannst es erneut mit deinem API-Key versuchen oder einen neuen eingeben."
  - Spanish: "La clave de API anterior no era válida. Esto significa que Anthropic ya no acepta esta clave. Puedes volver a probar tu clave o introducir una nueva."
- The alert of `remove_confirmed_invalid_API_key` stays as it is, because it explains why the page changes, and it is the only signal when no page owns the request.
- The API key removal flag records the removal in localStorage, because the flag describes the stored API key and shares its lifetime: `remove_confirmed_invalid_API_key` sets it together with `clear_stored_api_key`, and `write_stored_api_key` removes it. The flag survives a reload and a browser restart, so the next load after a removal that no page owned shows the removal notice too.
- The flag is not derived from "no API key while a user exists", because a backup restored into a fresh install leaves users and no API key, and the page would then name a rejection that never happened.
- The flag's key joins `local_storage_keys_left_alone`, like the API key, so no backup carries it and no restore changes it.
- `documentation/Otis_Manual.md` quotes the removal notice in First startup.
- Boundary with "The API key input shows and checks the whole key": both write `outcome_line`. The removal notice is what it shows for an empty input while the flag is set.

### The API key input shows and checks the whole key

State: `built`. Plan: none.

The API key input shows a whole Anthropic API key at once in the code font, and on every change of its content a check message names what is wrong with it. Documented in `documentation/platform/model_providers.md`, API key and cost; the page in `documentation/experience/application_flow.md`, the Technical config bullet; for Otis in `documentation/Otis_Manual.md`, Navigation and Technical Configuration.

- The input is a `textarea` with the id `anthropic_api_key_input`, `rows` 3, `cols` 38, `maxlength` 120, `wrap` soft, `spellcheck` off, `autocomplete` off, and the placeholder `sk-ant-…`. It remains a plain text field, as "A confirmed-invalid API key is removed" decided.
- Its own CSS rule overrides the global `width: 100%` and `min-height`, and sets `resize: none`, `font-family: var(--font-mono)`, and `word-break: break-all`, because without it the lines break at `_` and `-`.
- The content never holds a line break. Enter and `Ctrl+Enter` both run `Test`; no key combination inserts a line break, `Shift+Enter` included, and a disabled `Test` makes Enter do nothing. Line breaks in pasted text are removed, as an `input` with `type = "text"` does by itself.
- The page focuses the input after mounting it, because the `autofocus` attribute does not reach an element a page inserts later.
- The checks run on every `input` event, which fires on typing, on paste by hotkey or context menu, and on drop. They run on the trimmed content, and the first rule that applies decides:
  1. Empty: no check message.
  2. A leading part of `sk-ant-`: no check message, so typing by hand is not flagged.
  3. Not starting with `sk-ant-`, and an OpenAI API key: the OpenAI message.
  4. Not starting with `sk-ant-`: the not-Anthropic message.
  5. Starting with `sk-ant-` and not 108 characters long: the length message, which names the expected length and nothing else.
  6. Otherwise: no check message, and `Test` is enabled.
- `Test` is enabled exactly when the trimmed content starts with `sk-ant-` and is 108 characters long. Every `sk-ant-` key is treated as an API key, and no text names a kind of Anthropic key. Anthropic's answer to `Test` covers everything the checks do not.
- The check messages are new strings in the three catalogs:
  - The OpenAI message. English: "This is an OpenAI API key. This field needs an Anthropic API key. Anthropic API keys start with sk-ant-." German: "Das ist ein OpenAI-API-Key. Dieses Feld braucht einen Anthropic-API-Key. Anthropic-API-Keys beginnen mit sk-ant-." Spanish: "Esta es una clave de API de OpenAI. Este campo necesita una clave de API de Anthropic. Las claves de API de Anthropic empiezan por sk-ant-."
  - The not-Anthropic message. English: "This is not an Anthropic API key. Anthropic API keys start with sk-ant-." German: "Das ist kein Anthropic-API-Key. Anthropic-API-Keys beginnen mit sk-ant-." Spanish: "Esta no es una clave de API de Anthropic. Las claves de API de Anthropic empiezan por sk-ant-."
  - The length message. English: "The API key has the wrong length. An Anthropic API key has 108 characters. Make sure you copy all characters." German: "Der API-Key hat die falsche Länge. Ein Anthropic-API-Key hat 108 Zeichen. Achte darauf, alle Zeichen zu kopieren." Spanish: "La clave de API tiene una longitud incorrecta. Una clave de API de Anthropic tiene 108 caracteres. Asegúrate de copiar todos los caracteres."
- The input's border takes `--color-danger` exactly while a check message shows.
- `outcome_line` shows the check message for the current content, or the removal notice for an empty input, until `Test` runs. `Test`'s outcome then replaces it, and the next change of the content replaces the outcome.
- `documentation/Otis_Manual.md` quotes every check message in Technical Configuration, together with when `Test` is available and what Enter and `Ctrl+Enter` do in the API key input.
- Boundary with "The API key page explains a removed API key": that step owns the flag and the removal notice; this step owns what `outcome_line` shows for any content.

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone. The built steps brought their own tests.
