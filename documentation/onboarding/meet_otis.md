# Meet Otis

The final onboarding beat and the bootstrap of the person information (`Who I'm thinking with`). Implemented in `src/pages/onboarding/meet_otis_step.ts`; the steering prose is `otis/onboarding/meet_otis.script.md`.

## The meeting

Otis introduces itself first — anything else would be impolite. Its opening words are fixed interface copy per locale (`otis_opening_paragraphs`), rendered fresh every request as the meeting's opening exchange (`render_meeting_opening`) rather than stored; the model speaks only from the user's first answer onward. The opening is a brief, honest self-introduction and one open question, "who are you?", held wide — anything counts, and the user decides what the answer means. The opening deliberately ends on the bare question, with no hint list.

Under that opening question, and only there, sits an **"I'd rather not say at the moment"** button: the complete, costless no. Its label is sent verbatim as the closing message, followed by the meeting note (Composition and tools), and the meeting closes with Otis's reply. The offer is one-way: the Send that starts a turn removes the button from the page, and closing becomes Otis's job. A failed first Send leaves the offer spent: the page shows the opening question again without the button, the typed message returns to the textarea, and a reload restarts the meeting at the opening together with the offer. A failed turn that removed the API key is the exception (The meeting runs in one go).

Send is disabled while the textarea holds nothing but whitespace, and during a turn in flight. The rather-not-say button is disabled during a turn in flight. `disabled` marks a control that returns; the removal of the rather-not-say button is the one-way state. The rule for Send is `send_button_disabled` (`src/ui/send_button_state.ts`), shared with the prompt box, and the submit shortcut skips a disabled Send.

One round of gathering is enough. By default Otis closes right after the first answer, staying only when the user plainly wants to keep talking. The meeting is banter-light, so it stays quick — no heavy deferred-reveal gate here.

The scene shows Otis seated beside the user (`build_visual_representation_scene_image`), the visual form of the side-by-side co-thinker stance.

The text area is never focused by the page, neither on arrival nor after a reply: the person reads first, then comes to the box on their own. The page opens at the top and returns there whenever its main content changes in place.

## Composition and tools

The turn is composed as `character + chat_legend + meet_otis script + notebook_stance` for the system prompt, the script riding in the intent slot, with the recall message carrying the person information and notebook page titles (`otis/prompt_composition.md`). The recall message follows the same append-only rule as in a conversation (`otis/prompt_composition.md`, The conversation). The tools are the notebook bundle, the person-information bundle, the realm bundle, and an `end_meeting` bundle (onboarding-only). It runs through the same tool loop as a conversation turn.

On the rather-not-say turn only, the new user message holds two text blocks: the button's label, then the meeting note. The meeting note is the persona prose of `otis/onboarding/meet_otis.meeting_note.md`, English only, never translated and never shown to the person, which the code wraps in `<meeting_note>` and `</meeting_note>` (`compose_rather_not_say_user_message`, `src/otis/meeting_note.ts`). The tag marks the block as not the person's words, because `otis/chat_legend.md` tells Otis that the person's messages are their own. The meeting note tells Otis that its reply closes the meeting: the model receives the label in the interface language and never sees `wraps`. A typed message is one string, as in a conversation turn (`compose_new_user_message`), and never carries the meeting note. The meeting note travels in the turn's stored `messages`, so the transcript records what Otis was told.

A meeting turn is binary, like a conversation turn. The tools stage their writes in the turn's `Turn_write_set`, and on `reply_ready` one transaction stores the complete turn together with the staged writes (`platform/data_and_storage.md`, Unsent prompts and atomic turns). Any other outcome stores nothing. A message the person typed returns to the textarea exactly as it was at Send, and the person sends it again as a new turn, unless the turn removed the API key (The meeting runs in one go). A failed "I'd rather not say at the moment" returns nothing to the textarea, because its text is the button's label, not something the person wrote.

## The close

The person information is created empty as the conversation opens (an empty record is written if none exists). At the close, Otis writes its first sense of the person through `person_information_write` — its first write, through the same tool it uses ever after — and calls its `end_meeting` tool in the same turn. `end_meeting` is a real mechanism, not a hint: without it the model has no way out of the meeting and drifts into an ordinary conversation. If no write lands, the person information stays empty — honest, never broken.

Either party can wrap: the user's button or Otis's `end_meeting`. The rather-not-say turn carries `wraps` and runs as a full turn with its tools, so Otis can set down its first sense of the person; after `reply_ready` the page closes the meeting whether or not Otis called `end_meeting`. A failed rather-not-say turn stores nothing and leaves the button in place. The Continue forward step shows only once the meeting is wrapped, so the wrap is the only route to Home. On close the composer hides and the Continue forward step appears, which clears the resume step and lands on Home. The whole conversation is persisted in full in the `meetings` store under the kind `meet_otis`.

## The meeting runs in one go

The meeting has no resume. On load, before anything renders, a stored meeting that is not wrapped is discarded, and an interruption of any kind restarts the meeting at the opening. A failed turn is not an interruption: it stores nothing, the page stays, and only a reload restarts the meeting. `discard_unwrapped_meeting` (`src/storage/unwrapped_meeting_discard.ts`) reads the meeting record and, for a record `is_meeting_wrapped` answers false for, deletes it together with the person information and the notebook of that user in one transaction, so no partial reset survives. It returns the wrapped meeting it leaves in place, and that is the only meeting the page renders.

The discard covers everything the abandoned run wrote, because the person is not yet established. Outside Otis's own tools the only writer of the person information is the meeting's own empty creation, the notebook is written only by `notebook_tools`, and a person who has not wrapped the meeting has never reached Home, so nothing else of theirs sits in those stores. The empty person information is created after the discard rather than before it, or the discard would remove it again.

`meet_otis` stays in `resumable_onboarding_steps` (`src/initial_route.ts`): the step is resumable, the meeting is not. A load lands on the step, the discard fires, and the meeting begins again at the opening. No turn runs by itself on load.

A turn that ends with no API key stored, because its request removed a confirmed-invalid API key (`platform/model_providers.md`, API key and cost), leaves the meeting. Once `submit_new_turn` has settled and `set_in_flight` has ended its unload guard, the page navigates to `technical_config` (`API_key_entry_needed`, `src/pages/API_key_entry.ts`), and the message the person typed is discarded with the page. While the onboarding resume step is saved, that page offers neither Home nor Configuration, so the meeting's Home gate holds. After a successful test the initial route lands on the step, and the discard restarts the meeting at the opening.
