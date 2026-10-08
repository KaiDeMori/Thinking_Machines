# A PDF reaches Otis

## Purpose

Verifies the step "Attach a PDF to a prompt" of `Milestones/documents_intake.milestone.md`: a PDF attached in the prompt box reaches Otis as a document block, is stored in the turn's transcript, is shown by name above the prompt, and is read again on the next turn without being attached again.

## Preconditions

- The dev server (`npm run dev`) in Firefox or Chrome, with an API key stored.
- One small PDF, one or two pages, that states a fact Otis cannot know otherwise, such as an invented name or number. The person knows the fact and the file's name.
- The state is any state; a new conversation is started during the test.

## Steps

1. On `Home`, press `Start new conversation` and choose a question. Expected: the prompt box appears with `Attach PDF` beside `Send`.
2. Press `Attach PDF` and pick the PDF. Expected: the file's name is listed above the buttons with a `×` beside it.
3. Type a prompt that asks for the fact only the PDF holds, and press `Send`. Expected: the waiting screen appears.
4. Press `Show me`. Expected: the file's name stands above the prompt, and Otis's reply contains the fact.
5. Open the browser console and paste `Tasks/the_human_tests/documents_intake/attach_a_pdf_to_a_prompt/a_pdf_reaches_otis/inspect.js`. Expected: one line beginning with `DOCUMENT_PROBE inspect`, whose JSON holds `document_titles` with the file's name, `media_types` with `"application/pdf"`, every entry of `data_lengths` above 0, and `user_prompt` equal to the typed text.
6. Reload the page. Expected: the conversation opens on the same turn, with the file's name above the prompt.
7. Type a follow-up question about the PDF without attaching anything, and press `Send`, then `Show me`. Expected: no name above the second prompt, and Otis answers from the PDF's contents; in the console, the `[usage]` line of this turn shows a cache read above 0.

## What to report

- The `DOCUMENT_PROBE inspect` line from step 5, whole.
- Otis's sentence with the fact, from step 4.
- The `[usage]` line from step 7, whole.

The session model expects the probe's `document_titles` to equal the file's name, `data_lengths` to be about four thirds of the file's size in bytes, and the usage line to show the document served from cache on the second turn.

## Clean-up

Nothing to restore. The conversation stays on the shelf; delete it there through its `×` if it is not wanted.
