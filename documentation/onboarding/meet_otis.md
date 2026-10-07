# Meet Otis

Meet Otis is the last onboarding step. In it, Otis writes the person information for the first time. The steering prose is `otis/onboarding/meet_otis.script.md`.

## The meeting

Source folder: `src/pages/onboarding/`.

Otis introduces itself first — anything else would be impolite. Its opening words are fixed interface copy per locale (`otis_opening_paragraphs`), rendered fresh every request as the meeting's opening exchange (`render_meeting_opening`); the model speaks from the person's first answer onward. The opening is a brief, honest self-introduction and one open question, "who are you?", held wide — anything counts, and the person decides what the answer means. The opening ends on the bare question.

Under that opening question, and only there, sits an **"I'd rather not say at the moment"** button: the complete, costless no. Its label is sent verbatim as the closing message, followed by the meeting note, and the meeting closes with Otis's reply. The offer is one-way: the Send that starts a turn removes the button from the page, and closing becomes Otis's job. A failed first Send leaves the offer spent: the page shows the opening question again without the button, the typed message returns to the textarea, and a reload restarts the meeting at the opening together with the offer. A failed turn that removed the API key is the exception.

Send is disabled while the textarea holds nothing but whitespace, and during a turn in flight. The rather-not-say button is disabled during a turn in flight. `disabled` marks a control that returns; the removal of the rather-not-say button is the one-way state. The rule for Send is `send_button_disabled`, shared with the prompt box, and the submit shortcut skips a disabled Send. Send carries the send marker `data-send-shortcut`, so Ctrl+Enter outside a text field presses it as well (`send_from_anywhere`).

Follow-up turns can happen, and Otis keeps them few. Otis closes the meeting once it has set down its first sense of the person. The meeting is banter-light and quick: Otis's reply shows as soon as it arrives.

The scene shows Otis seated beside the person (`build_visual_representation_scene_image_when_ready`), the visual form of the side-by-side co-thinker stance. Its alt text is the catalog key `onboarding.meet_otis.scene_alt`, which addresses the person, as the alt texts of the Conversation's scenes do.

The page leaves the text area unfocused, on arrival and after a reply: the person reads first, then comes to the box on their own. The page opens at the top and returns there whenever its main content changes in place.

## The meeting note

Source folder: `src/otis/`.

The meeting note is the persona prose of `otis/onboarding/meet_otis.meeting_note.md`, in English and never shown to the person. The code wraps it in `<meeting_note>` and `</meeting_note>` (`compose_rather_not_say_user_message`). The tag marks the block as not the person's words, because `otis/chat_legend.md` tells Otis that the person's messages are their own. The meeting note tells Otis that its reply closes the meeting: the model receives the label in the interface language and never sees `wraps`. The meeting note travels in the turn's stored `messages`, so the transcript records what Otis was told.

## The meeting turn

Source folders: `src/pages/onboarding/`, `src/storage/`.

A meeting turn is binary, like a conversation turn. The tools stage their writes in the turn's `Turn_write_set`, and on `reply_ready` one transaction stores the complete turn together with the staged writes. Any other outcome stores no personal data; the usage ledger and the diagnostics log record every response regardless of the outcome. A message the person typed returns to the textarea exactly as it was at Send, and the person sends it again as a new turn, unless the turn removed the API key. A failed "I'd rather not say at the moment" returns nothing to the textarea, because its text is the button's label.

## The close

Source folder: `src/pages/onboarding/`.

The page writes an empty person information record when it loads, if none exists. At the close, Otis writes its first sense of the person through `person_information_write` — its first write, through the same tool it uses ever after — and calls its `end_meeting` tool in the same turn. `end_meeting` gives Otis its way out of the meeting; a model without it drifts into an ordinary conversation. If no write lands, the person information stays empty, a valid and honest state.

Either party can wrap: the person's button or Otis's `end_meeting`. The rather-not-say turn carries `wraps` and runs as a full turn with its tools, so Otis can set down its first sense of the person; after `reply_ready` the page closes the meeting whether or not Otis called `end_meeting`. A failed rather-not-say turn stores nothing and leaves the button in place. The Continue forward step shows only once the meeting is wrapped, so the wrap is the only route to Home. On close the composer hides and the Continue forward step appears, which sets the onboarding completion flag, clears the resume step, and lands on Home. The whole meeting is stored in the `meetings` store under the kind `meet_otis`.

## The meeting runs in one go

Source folders: `src/pages/onboarding/`, `src/storage/`, `src/ui/`.

On load, before anything renders, a stored meeting that is not wrapped is discarded, so an interruption of any kind restarts the meeting at the opening. A failed turn stores no personal data and leaves the page in place; only a reload restarts the meeting. `discard_unwrapped_meeting` reads the meeting record and, for a record whose `wrapped` is false, deletes it together with the person information and the notebook in one transaction, so the reset happens whole. It returns the wrapped meeting it leaves in place, and that is the only meeting the page renders.

The discard covers every personal record the abandoned run wrote, because the person is not yet established; the run's usage records and log entries stay, as they do for every response. Outside Otis's own tools the only writer of the person information is the meeting's own empty creation, the notebook is written only by `notebook_tools`, and a person who has not wrapped the meeting has never reached Home, so nothing else of theirs sits in those stores. The empty person information is created after the discard rather than before it, or the discard would remove it again.

`meet_otis` is in `resumable_onboarding_steps`: the step is resumable, the meeting is not. A load lands on the step, the discard fires, and the meeting begins again at the opening. A turn runs only when the person sends.

The unload guard spans the unwrapped meeting, because a reload discards it. The guard begins once the page has loaded an unwrapped meeting, and it ends when `commit_meeting_turn` sets `wrapped`, because a reload of a wrapped meeting restarts nothing. After a failed load the page shows the error, and a reload is the retry. A turn that ends with the page detached ends the guard: a halt notice has replaced the application, and a reload from the notice asks nothing. The warning is the browser's own leave-site dialog, with the browser's own text, shown once the person has interacted with the page. The manual describes the restart, and the meet-Otis page leaves it to the manual.

A turn that ends with no API key stored, because its request removed a confirmed-invalid API key, leaves the meeting. Once `submit_new_turn` has settled, the page ends the meeting's unload guard and navigates to `technical_config` (`API_key_entry_needed`), and the message the person typed is lost with the page. That page offers Home and Configuration only once the onboarding completion flag is set, so the meeting's Home gate holds. After a successful test the initial route lands on the step, and the discard restarts the meeting at the opening.
