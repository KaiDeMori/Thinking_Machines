# Documents intake

A person attaches one or more PDF files to a prompt, and Otis reads them in that turn and in every later turn of the conversation; the page shows the files' names above the prompt they were sent with. In the code, each file travels as a `document` content block in the turn's user message, stored in the turn's transcript and replayed with it.

## Terminology

- Document, `document` — a PDF file attached to a prompt, carried as the Messages API's `document` content block, with the file's name as the block's `title`.

## Facts

- `compose_new_user_message` (`src/otis/conversation_turn.ts`) builds the new user message as one string, passed through `escape_shown_in_chat_markers`; `start_conversation_turn` and `run_conversation_turn` take the prompt as `user_prompt: string`.
- `Stored_turn.messages` (`src/storage/conversation_store.ts`) holds the turn's wire transcript verbatim; `validate_stored_turn` checks it as an array only; `replayed_prefix_from_turns` (`src/otis/conversation_turn.ts`) replays it unchanged, so a content block stored there reaches the next request byte-identical, which the thinking binding needs (`documentation/platform/model_providers.md`, The conversation check).
- `Content_block_param` (`src/anthropic/anthropic_types.ts`) re-exports the SDK's beta content block union, which carries the document block.
- The prompt box (`src/pages/prompt_box.ts`) calls `start_conversation_turn` on Send; `send_button_disabled` (`src/ui/send_button_state.ts`) disables Send while the text is whitespace only; the unsent prompt store keeps the text alone.
- `create_turn_prompt` (`src/pages/turn_prompt.ts`) shows `user_prompt` as plain text above the reply, collapsed to one line with a chevron.
- The conversation's request is logged as its envelope without the messages (`log_model_request`, `src/diagnostics/file_log.ts`); the prompt text is logged at turn start (`log_turn_start`). No message block enters the diagnostics log.
- The backup carries `messages` as JSON (`src/backup/backup_archive.ts`); a base64 string passes through `externalise_blobs` unchanged.
- The Messages API takes a PDF as a `document` block with a base64 source, without a beta; the request is limited to 32 MB and 600 pages on a 1M-context model, both counted on the whole request, so on every document of a conversation together; the PDF is standard and unencrypted; each page is processed as an image and as its text, 1,500 to 3,000 text tokens per page plus the image's tokens; a PDF is placed before the text. Source: the PDF support page of the Claude documentation, read 2026-10-08.

## Decisions

- A document travels in the turn's user message as the API's `document` block with a base64 source and the file's name as `title`, ahead of the text block, because the transcript is stored and replayed verbatim and the backup carries it, so the file stays in the browser and nothing new is stored.
- `user_prompt` stays the person's words alone: the shelf's first prompt line and the turn-start log entry derive from it as they do; the names of a turn's documents are read from its transcript's blocks where the page shows them.
- Several documents may go with one prompt, one block each, in the order the person chose them.
- A prompt with documents still needs words: Send stays disabled while the text is whitespace only.
- The names of a turn's documents stand above its prompt on every page that shows the turn.
- Accepted: no check against the API's limits before Send; a request over 32 MB or 600 pages fails its turn with the ordinary notice, and the manual states the limits.
- Accepted: a file chosen and not yet sent is not persisted; a reload before Send drops it, and the text stays.
- Accepted: citations stay off; Otis names pages in its own words.
- Accepted: the file picker filters for PDF; a file of another type that reaches the request fails the turn with the ordinary notice.
- This milestone runs without the agent sequence of `prompts/Workflows_and_reviews.md`: the main model writes the step's decisions here, implements the step itself, and verifies with `tsc` and the build. The user's exception for this milestone, because the test suite does not exist and the deadline is a person's.

## Open decisions

- none.

## Out of scope

- The Files API: a document kept at Anthropic under an id. It touches this milestone at the block's `source` only, which stays base64.
- Text extraction in the browser: the API processes the PDF.
- A document outside its turn: a library, a document shared across conversations, a viewer in the app. The page shows the name only.
- Citation rendering: the reply is rendered as it is today.
- Images as attachments: the file picker takes PDF only.
- The Otis 1 import: an imported conversation carries no documents.

## Steps

### Attach a PDF to a prompt

State: `built`. Plan: none.

The prompt box takes PDF files beside the text, the turn carries them as document blocks, and the page shows their names above the prompt. Documented in `documentation/platform/model_providers.md`, Documents intake.

- The prompt box gets a file control labelled from the catalogs, accepting `.pdf` and several files; the chosen names are listed beside it, each removable, and the list is cleared when the turn starts.
- At Send, each file is read in the browser as base64 and handed to `start_conversation_turn` beside `user_prompt`; `compose_new_user_message` builds the content as the document blocks, titled with the file names, followed by the text block.
- The turn's prompt view lists the names above the prompt text, read from the turn's transcript.
- The catalogs get the control's label and the names' heading in English, German, and Spanish.
- Documentation: `documentation/Otis_Manual.md`, Starting a conversation and the glossary; `documentation/platform/model_providers.md`, Documents intake; `documentation/otis/prompt_composition.md`, The conversation; `documentation/experience/application_flow.md`, The prompt box and Conversation.

### Test reconciliation

State: `built`. Plan: none.

The test suite does not exist (`documentation/platform/technology.md`, Testing), so this step is `tsc` and `npm run build` without errors, and the human test of the step above, `Tasks/the_human_tests/documents_intake/attach_a_pdf_to_a_prompt/a_pdf_reaches_otis/test.md`: a person attaches a PDF of their own, sees its name above the prompt, and Otis answers from its contents.
