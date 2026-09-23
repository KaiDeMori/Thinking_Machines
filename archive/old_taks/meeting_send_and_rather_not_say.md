# Send and the rather-not-say offer

The specification is the three steps "Send is disabled on whitespace alone", "The rather-not-say offer is spent at the first Send", and "The meeting gates Home" in `documentation/roadmap_and_milestones.md`, section "Current Milestone", milestone "Meeting polish — the meet-Otis step". Their decisions are closed. The three steps are planned and built as one plan, because all three change the turn submission in `src/pages/onboarding/meet_otis_step.ts`.

## Design

### The shared rule for Send

One pure function serves both Sends. It lives in a new module `src/ui/send_button_state.ts`, next to the other page-independent UI helpers (`unload_guard.ts`, `viewport.ts`):

```ts
export function send_button_disabled(textarea_value: string, busy: boolean): boolean {
  return busy || textarea_value.trim() === "";
}
```

The function carries no comment: its name and its parameters state the rule.

`busy` is the page's own span:

- The meeting: `turn_in_flight`.
- The prompt box: a new local flag `send_running`, true while `handle_send` runs past its validation branches.

Each page owns one local function that is the only writer of `send_button.disabled`:

- The meeting: `apply_send_button_state()` writes `send_button.disabled = send_button_disabled(prompt_input.value, turn_in_flight)`.
- The prompt box: `apply_send_button_state()` writes `send_button.disabled = send_button_disabled(prompt_input.value, send_running)`.

The textarea is never toggled `disabled`. The rule disables the send button only.

The submit shortcut needs no change: `handle_keydown` in `src/input_shortcuts.ts` returns without clicking when the submit button it finds is `disabled`, so the disabled state covers the click and the shortcut. A click on a disabled button dispatches no `click` event, so both empty-Send branches go without a replacement check.

### Every write outside the `input` event

A programmatic write to `prompt_input.value` fires no `input` event. Each such write, and each write of the busy span, is followed by a call to `apply_send_button_state()`.

The meeting (`src/pages/onboarding/meet_otis_step.ts`):

- The `input` event: `prompt_input.addEventListener("input", apply_send_button_state)`, registered where the send button is constructed.
- Construction: `apply_send_button_state()` runs once, directly after the declaration `let turn_in_flight = false;`. It must not run earlier: `apply_send_button_state` reads `turn_in_flight`, and reading a `let` before its declaration has executed throws a `ReferenceError`. At load the textarea is empty, so Send starts disabled.
- The send button's click listener writes `prompt_input.value = ""` and then calls `submit_new_turn`, whose first statements, `set_log_key` and `set_in_flight(true)`, run synchronously before its first `await`. `set_in_flight(true)` recomputes the state.
- `set_in_flight`: the line `send_button.disabled = in_flight` is replaced by `apply_send_button_state()`, placed after `turn_in_flight = in_flight`.
- The `finally` of `submit_new_turn` writes `prompt_input.value = text_at_send` when the turn did not commit, then calls `render_latest_reply()`, then `set_in_flight(false)`. `set_in_flight(false)` recomputes the state after the restore, so the `finally` needs no extra call. After a committed typed turn the textarea is empty and Send is disabled. After a failed typed turn the textarea holds `text_at_send`, whose trimmed value is non-empty, and Send is enabled. After a rather-not-say turn the textarea holds what it held at the click, and Send follows it.
- The wrapped state hides the whole composer (`composer.hidden = in_flight || wrapped` in `set_in_flight`, and `show_wrapped_state`), so nothing reads Send's `disabled` there. `send_button_disabled` does not take `wrapped` as an input, and `show_wrapped_state` does not change.

The prompt box (`src/pages/prompt_box.ts`):

- The `input` event: `apply_send_button_state()` is the first statement of the existing `input` listener, before the `get_session()` early return. The early return fires on Conversation start before an intent is chosen, and the rule must hold there too.
- Construction: `apply_send_button_state()` runs once, directly after the unsent-prompt restore (the block that reads `read_unsent_prompt` and writes `prompt_input.value = saved_prompt`). It runs whether or not the restore wrote the textarea. On Conversation start the box opens empty, so Send starts disabled. On the Conversation page a restored non-whitespace prompt enables Send, and a restored whitespace-only prompt leaves it disabled.
- `clear_input`: after `prompt_input.value = ""`, it calls `apply_send_button_state()`. The Conversation page calls `clear_input` on `reply_ready`, so Send is disabled afterwards.
- `handle_send`: `send_button.disabled = true` is replaced by `send_running = true;` followed by `apply_send_button_state();`. The `finally` replaces `send_button.disabled = false` with `send_running = false;` followed by `apply_send_button_state();`. Send does not clear the textarea, so after the `finally` Send is enabled again while the textarea holds the sent text.

`send_running` is declared with `let send_running = false;` before the construction call of `apply_send_button_state()`, for the same reason as `turn_in_flight` above.

The validation branches of `handle_send` for `no_api_key`, `choose_question_first`, and a null `user_id` stay. The empty-Send branch goes: `const user_prompt = prompt_input.value.trim();` stays and is passed to `start_conversation_turn`; the `if (!user_prompt)` block that writes `text.prompt_box.type_something_first` is removed.

### The removal of `rather_not_say_button`

The send button's click listener becomes:

```ts
send_button.addEventListener("click", () => {
  if (turn_in_flight) return;
  const text_at_send = prompt_input.value;
  const user_message = text_at_send.trim();
  prompt_input.value = "";
  rather_not_say_button.remove();
  void submit_new_turn(user_message, false, text_at_send);
});
```

- The removal sits after the `turn_in_flight` guard and directly before `submit_new_turn`, so a Send the listener rejects spends nothing.
- The listener refers to `rather_not_say_button`, which is declared after it. This is valid: the listener runs only on a click, after the declaration has executed. The listener already refers to `turn_in_flight` the same way.
- `remove()` on an element that is already detached does nothing, so a second Send needs no guard.
- The listener of `rather_not_say_button` goes with the element; nothing is left to guard.

Both `hidden` assignments of `rather_not_say_button` are removed:

- The construction-time `rather_not_say_button.hidden = turns.length > 0;`.
- The line `rather_not_say_button.hidden = turns.length > 0;` in `set_in_flight`.

Nothing writes `rather_not_say_button.hidden` afterwards. The button is visible from construction until the first Send that starts a turn.

After the change, `set_in_flight` reads:

```ts
function set_in_flight(in_flight: boolean): void {
  if (in_flight && !turn_in_flight) begin_unload_guard();
  if (!in_flight && turn_in_flight) end_unload_guard();
  turn_in_flight = in_flight;
  apply_send_button_state();
  rather_not_say_button.disabled = in_flight;
  composer.hidden = in_flight || wrapped;
}
```

`set_in_flight` writes only `disabled` to the button. Before the first Send, `disabled` covers the in-flight span of a rather-not-say turn: a failed rather-not-say turn leaves the button in the page and enabled. After the first Send the element is detached, and the write has no effect on the page.

### The meeting note

The file is `otis/onboarding/meet_otis.meeting_note.md`. Its content is exactly one line followed by a newline:

```
They pressed the button to let the question rest. My reply closes our meeting.
```

The file holds persona prose, English only, like `otis/onboarding/meet_otis.script.md`. It is never translated and never shown to the person.

The import is added to `src/otis/otis_prose_layers.ts`, the loader seam for the files under `otis/`, next to the import of the script:

```ts
import otis_meet_otis_meeting_note from "../../otis/onboarding/meet_otis.meeting_note.md?raw";
```

`otis_meet_otis_meeting_note` is added to the existing `export { … }` list of that module.

The tag and the message are composed in a new module `src/otis/meeting_note.ts`:

```ts
import type { Message_param } from "../anthropic/anthropic_types";
import { otis_meet_otis_meeting_note } from "./otis_prose_layers";
import { escape_shown_in_chat_markers } from "./shown_in_chat";

const meeting_note_tag = "meeting_note";

// The tag marks the block as not the person's words: otis/chat_legend.md tells Otis that the person's messages are their own. The model receives the rather-not-say label in the interface language and never sees `wraps`, so the note is what tells Otis that its reply closes the meeting.
export function render_meeting_note(): string {
  return `<${meeting_note_tag}>${otis_meet_otis_meeting_note.trim()}</${meeting_note_tag}>`;
}

export function compose_rather_not_say_user_message(label: string): Message_param {
  return {
    role: "user",
    content: [
      { type: "text", text: escape_shown_in_chat_markers(label) },
      { type: "text", text: render_meeting_note() },
    ],
  };
}
```

`render_meeting_note()` returns exactly `<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>`, with no line break inside the tags.

In `submit_new_turn`, the line `const new_user_message = compose_new_user_message(user_message);` becomes:

```ts
// Only the rather-not-say turn wraps, so `wraps` selects its two-block message; a typed turn keeps the one-string message a conversation turn sends.
const new_user_message = wraps
  ? compose_rather_not_say_user_message(user_message)
  : compose_new_user_message(user_message);
```

- The rather-not-say click listener passes `text.onboarding.meet_otis.rather_not_say_button` as `user_message` and `true` as `wraps`. The send click listener passes `false`. So `wraps` is true exactly on the rather-not-say turn.
- `compose_new_user_message` in `src/otis/conversation_turn.ts` does not change. A typed meeting turn and every conversation turn keep their one-string new user message.
- `new_user_message` reaches `run_otis_turn` and `compose_turn_transcript` as before, so the meeting note travels in the turn's stored `messages`.
- `build_meeting_turn_record(user_message, wraps)` does not change: the stored `user_message` of a rather-not-say turn is the label, without the note.
- `reply_text_of_transcript` reads only the closing assistant message, so the note never reaches the rendered reply.
- `validate_stored_meeting_turn` checks `messages` only as an array, so no stored shape changes.

### What does not change

- `closes_meeting = wraps || otis_ended_meeting` and the page's wrap logic (`show_wrapped_state`, `continue_button.hidden = !wrapped`, `composer.hidden = wrapped`).
- The rather-not-say click listener.
- The absent-API-key branch at the start of `submit_new_turn`.
- The `begin_unload_guard` and `end_unload_guard` calls in `set_in_flight`, with their conditions.
- The textarea is never toggled `disabled`, on either page.

## Implementation steps

1. Add the shared rule.
   - New file `src/ui/send_button_state.ts`: the exported function `send_button_disabled(textarea_value: string, busy: boolean): boolean`, without a comment, as the Design section specifies.
   - `tsc` reports no errors: this step only adds code, and an unused export is not an error under `noUnusedLocals`.
2. Apply the rule to the prompt box.
   - `src/pages/prompt_box.ts`: add the import of `send_button_disabled` from `../ui/send_button_state`. Add `let send_running = false;` and the local function `apply_send_button_state()` as the Design section specifies, both declared before the unsent-prompt restore. Call `apply_send_button_state()` once directly after the unsent-prompt restore block. Make `apply_send_button_state()` the first statement of the existing `input` listener, before the `get_session()` early return. In `clear_input`, call `apply_send_button_state()` after `prompt_input.value = ""`. In `handle_send`, remove the `if (!user_prompt)` block that writes `text.prompt_box.type_something_first`, keep `const user_prompt = prompt_input.value.trim();`, replace `send_button.disabled = true` with `send_running = true;` and `apply_send_button_state();`, and in the `finally` replace `send_button.disabled = false` with `send_running = false;` and `apply_send_button_state();`.
   - `tsc` reports no errors: `text.prompt_box.type_something_first` is still in the contract, and `user_prompt` is still read by `start_conversation_turn`.
3. Add the meeting note.
   - New file `otis/onboarding/meet_otis.meeting_note.md` with the one line the Design section specifies.
   - `src/otis/otis_prose_layers.ts`: add the `?raw` import of `../../otis/onboarding/meet_otis.meeting_note.md` as `otis_meet_otis_meeting_note`, and add `otis_meet_otis_meeting_note` to the `export { … }` list.
   - New file `src/otis/meeting_note.ts`: `meeting_note_tag`, `render_meeting_note` with its one comment, and `compose_rather_not_say_user_message` without a comment, as the Design section specifies.
   - `tsc` reports no errors: this step only adds code. `vite/client` declares the `?raw` module type.
4. Rewrite the meeting page's submission.
   - `src/pages/onboarding/meet_otis_step.ts`: add the imports of `send_button_disabled` from `../../ui/send_button_state` and `compose_rather_not_say_user_message` from `../../otis/meeting_note`. Keep the import of `compose_new_user_message`.
   - Rewrite the send button's click listener as the Design section specifies: the empty-Send branch goes, and `rather_not_say_button.remove()` sits directly before `submit_new_turn`.
   - Register `prompt_input.addEventListener("input", apply_send_button_state)` after the send button's click listener.
   - Remove the construction-time `rather_not_say_button.hidden = turns.length > 0;`.
   - Add the local function `apply_send_button_state()` as a function declaration directly before `set_in_flight`. Call `apply_send_button_state()` once directly after `let turn_in_flight = false;`.
   - Rewrite `set_in_flight` as the Design section specifies.
   - In `submit_new_turn`, replace the `new_user_message` line with the `wraps` selection and its comment, as the Design section specifies. Nothing else in `submit_new_turn` changes.
   - `tsc` reports no errors: `text.prompt_box.type_something_first` has no reader left in `src/`, and an unread key of the contract is not an error.
5. Remove the unused string.
   - `src/localisation/UI_strings_contract.ts`: remove `type_something_first: string;` from `prompt_box`.
   - `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, and `src/localisation/UI_strings_espanol.ts`: remove the `type_something_first` entry from `prompt_box`. The contract and the three catalogs change in this one step, because each catalog is declared `satisfies UI_strings` and `tsc` rejects a key the contract does not declare.
   - `tsc` reports no errors in `src/`. `tsconfig.json` includes `tests/`, so a test file that reads `type_something_first` makes `tsc` report an error in that test file. The implementer does not edit `tests/`; such an error is handed to the test-writer.
6. Update the documentation.
   - Apply every change of the Documentation section below, in the files it names.
   - `tsc` is unaffected: this step changes only markdown.

## Documentation

`documentation/roadmap_and_milestones.md` is not part of this section; the main model updates it at the close. `documentation/platform/internationalisation.md` names no string this plan removes, so none of its statements change. `documentation/INDEX.md` gains no entry: this plan adds no document.

### `documentation/onboarding/meet_otis.md`

Section "The meeting", the paragraph that begins "Under that opening question, and only there": replace the two sentences "Its label is sent verbatim as the closing message and wraps the meeting. Once the user has said something, the button retires (it hides once the meeting holds a stored turn) and closing becomes Otis's job." with:

"Its label is sent verbatim as the closing message, followed by the meeting note (Composition and tools), and the meeting closes with Otis's reply. The offer is one-way: the Send that starts a turn removes the button from the page, and closing becomes Otis's job. A failed first Send leaves the offer spent: the page shows the opening question again without the button, the typed message returns to the textarea, and a reload restarts the meeting at the opening together with the offer."

Section "The meeting": add a new paragraph directly after that paragraph:

"Send is disabled while the textarea holds nothing but whitespace, and during a turn in flight. The rather-not-say button is disabled during a turn in flight. `disabled` marks a control that returns; the removal of the rather-not-say button is the one-way state. The rule for Send is `send_button_disabled` (`src/ui/send_button_state.ts`), shared with the prompt box, and the submit shortcut skips a disabled Send."

Section "Composition and tools": add a new paragraph directly after the paragraph that begins "The turn is composed as":

"On the rather-not-say turn only, the new user message holds two text blocks: the button's label, then the meeting note. The meeting note is the persona prose of `otis/onboarding/meet_otis.meeting_note.md`, English only, never translated and never shown to the person, which the code wraps in `<meeting_note>` and `</meeting_note>` (`compose_rather_not_say_user_message`, `src/otis/meeting_note.ts`). The tag marks the block as not the person's words, because `otis/chat_legend.md` tells Otis that the person's messages are their own. The meeting note tells Otis that its reply closes the meeting: the model receives the label in the interface language and never sees `wraps`. A typed message is one string, as in a conversation turn (`compose_new_user_message`), and never carries the meeting note. The meeting note travels in the turn's stored `messages`, so the transcript records what Otis was told."

Section "The close": replace the sentence "Either party can wrap: the user's button (which marks the turn as wrapping) or Otis's `end_meeting`." with:

"Either party can wrap: the user's button or Otis's `end_meeting`. The rather-not-say turn carries `wraps` and runs as a full turn with its tools, so Otis can set down its first sense of the person; after `reply_ready` the page closes the meeting whether or not Otis called `end_meeting`. A failed rather-not-say turn stores nothing and leaves the button in place. The Continue forward step shows only once the meeting is wrapped, so the wrap is the only route to Home."

### `documentation/platform/data_and_storage.md`

Section "The atomic meeting turn": add a new bullet directly after the bullet that begins "On `reply_ready`, `commit_meeting_turn`":

"- The stored `messages` of a rather-not-say turn hold its new user message as two text blocks, the label and the meeting note (`onboarding/meet_otis.md`, Composition and tools). The stored `user_message` is the label alone. No stored shape changes: `validate_stored_meeting_turn` checks `messages` only as an array, and user messages with block-array content occur in every turn that calls a tool."

### `documentation/otis/prompt_composition.md`

Section "The conversation", the paragraph that begins "The `messages` a request carries": append the sentence:

"The new user message is the person's text as one string (`compose_new_user_message`); the one exception is meet-Otis's rather-not-say turn (Onboarding composition)."

Section "Onboarding composition": append the sentence:

"On the rather-not-say turn, the new user message holds two text blocks, the button's label and the meeting note: the text of `otis/onboarding/meet_otis.meeting_note.md` wrapped in `<meeting_note>` by `compose_rather_not_say_user_message` (`src/otis/meeting_note.ts`), which tells Otis that its reply closes the meeting (`onboarding/meet_otis.md`, Composition and tools)."

### `documentation/experience/application_flow.md`

Section "Structure", the paragraph that begins "One `render_*` function per step": append the sentence:

"Its Send is disabled while the textarea holds nothing but whitespace and while `handle_send` runs (`send_button_disabled`, `src/ui/send_button_state.ts`, the rule meet-Otis's Send shares), and the submit shortcut skips a disabled Send (`handle_keydown`, `src/input_shortcuts.ts`)."

### `documentation/platform/model_refusals.md`

The paragraph that begins "In the app, `classify_model_response`": replace the sentence "Meet-Otis shows the interrupted line with the failure on its status line and keeps the turn pending: an empty Send runs it again, and a reload discards the unwrapped meeting and restarts it at the opening (`onboarding/meet_otis.md`)." with:

"Meet-Otis shows the interrupted line with the failure on its status line and stores nothing: a failed typed turn returns the typed message to the textarea, from where the person sends it again, and a failed rather-not-say turn leaves the button in place; a reload discards the unwrapped meeting and restarts it at the opening (`onboarding/meet_otis.md`)."

### `documentation/Otis_Manual.md`

Section "Onboarding": replace the sentence "The button `I'd rather not say at the moment.` under Otis's first question ends it at once." with:

"The button `I'd rather not say at the moment.` under Otis's first question ends it with Otis's reply. The button is available until the first `Send`."

Section "Waiting for the reply": replace the sentence "`Send` starts the turn." with:

"`Send` starts the turn. It is available once the prompt box holds text other than spaces and line breaks."

## Asserted behaviours

The test-writer turns each item into a test. "The textarea" and "Send" are the page's `textarea` and its button marked `data-submit-shortcut`. "Typing" means writing `prompt_input.value` and dispatching an `input` event on the textarea. "The submit shortcut" means `install_submit_shortcuts()` followed by a `keydown` event with `key: "Enter"` and `ctrlKey: true` dispatched on the textarea. Existing tests that read `text.prompt_box.type_something_first`, assert the status text of an empty Send, or assert `rather_not_say_button.hidden` are rewritten against the behaviours below or removed.

### `send_button_disabled`

- `send_button_disabled("", false)` returns `true`.
- `send_button_disabled(" \n\t ", false)` returns `true`.
- `send_button_disabled("hello", false)` returns `false`.
- `send_button_disabled("  hello  ", false)` returns `false`.
- `send_button_disabled("hello", true)` returns `true`.

### The prompt box

- A prompt box created with `get_session` returning `null` has Send disabled.
- In a prompt box whose `get_session` returns `null`, typing `"hello"` enables Send.
- Typing `"hello"` and then typing `"   "` leaves Send disabled.
- A prompt box on the Conversation page whose conversation has the unsent prompt `"draft"` has Send enabled at construction.
- A prompt box on the Conversation page whose conversation has the unsent prompt `"   "` has Send disabled at construction.
- After typing `"hello"`, `clear_input()` leaves the textarea empty and Send disabled.
- While `session.persist_if_needed()` in a Send is unresolved, Send is disabled; after the Send completes, the textarea still holds the sent text and Send is enabled.
- With the textarea holding `"   "`, the submit shortcut does not call `start_conversation_turn`.
- A Send with the textarea holding `"  hello  "` calls `start_conversation_turn` with `user_prompt` `"hello"`.

### The meet-Otis page

- On load with no stored meeting, Send is disabled, the rather-not-say button is in the document and not hidden, and the Continue forward step is hidden.
- Typing `"Kai"` enables Send; typing `"  \n "` afterwards disables it.
- With the textarea holding `"   "`, the submit shortcut starts no model request, and the rather-not-say button stays in the document.
- Directly after a Send with the textarea holding `"Kai"`, before the model request resolves, the rather-not-say button is not in the document (`isConnected` is `false`), and Send is disabled.
- A first typed turn whose outcome is `refused` stores nothing, leaves the rather-not-say button out of the document, leaves the textarea holding exactly the value it held at Send, and leaves Send enabled.
- A typed turn that ends in `reply_ready` without `end_meeting` leaves the textarea empty, Send disabled, and the rather-not-say button out of the document.
- A typed turn's request carries a new user message whose `content` is the string equal to the trimmed text.
- A rather-not-say turn's request carries a new user message whose `role` is `"user"` and whose `content` is an array of exactly two text blocks: the first with `text` equal to `text.onboarding.meet_otis.rather_not_say_button`, the second with `text` equal to `<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>`.
- A rather-not-say turn that ends in `reply_ready` without an `end_meeting` call stores a meeting with `wrapped: true` and one turn whose `wraps` is `true` and whose `user_message` equals `text.onboarding.meet_otis.rather_not_say_button`; the page hides the composer and shows the Continue forward step.
- The stored `messages` of that rather-not-say turn contain the new user message with both text blocks, the second equal to the meeting note string above.
- The rendered reply after that rather-not-say turn is the closing assistant text and does not contain `meeting_note`.
- Directly after a click on the rather-not-say button, before the model request resolves, the rather-not-say button is in the document and disabled, and Send is disabled.
- A rather-not-say turn whose outcome is `refused` stores nothing, and afterwards the rather-not-say button is in the document, not hidden, and not disabled.
- A rather-not-say turn clicked while the textarea holds `"Kai"` and whose outcome is `refused` leaves the textarea holding `"Kai"` and Send enabled.
- A load with a stored wrapped meeting whose rather-not-say turn holds the two-block new user message reads through `read_meeting` without error, shows the Continue forward step, and renders the closing assistant text as the reply.

### The meeting note

- `render_meeting_note()` returns exactly `<meeting_note>They pressed the button to let the question rest. My reply closes our meeting.</meeting_note>`.
- `compose_rather_not_say_user_message("a <shown_in_chat> b")` returns a message whose first text block equals `escape_shown_in_chat_markers("a <shown_in_chat> b")` and whose second text block equals `render_meeting_note()`.
- `compose_new_user_message("hello")` returns `{ role: "user", content: "hello" }`: the conversation turn's new user message does not change.

### The string contract

- None of the English, Deutsch, and Español catalogs has the key `type_something_first` in `prompt_box`.

## Out of scope

- "The state `wrapped_awaiting_continue`": vocabulary only; this plan implements nothing of it.
- "A confirmed-invalid API key is removed": `classify_http_status`, `write_stored_api_key`, and `clear_stored_api_key` stay as they are.
- "The unload guard covers the meeting": the `begin_unload_guard` and `end_unload_guard` calls in `set_in_flight` keep their place and their conditions.
- "The meeting always has an API key": the absent-API-key branch at the start of `submit_new_turn` and the `no_api_key` branch in `handle_send` stay.
- "Cost is not a concern", "A second tab is out of scope", and "Battery death, crashes, and power loss are out of scope": no implementation.
- "Test reconciliation": the milestone's closing step.
- `documentation/roadmap_and_milestones.md` and `Status.md`: the main model updates them at the close.
