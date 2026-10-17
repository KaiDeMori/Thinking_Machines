# The native tool seam

Content from outside the conversation enters Otis's window through the app. A native tool that brings in anything the app could read, a page, runs inside a request of the app's own, and Otis receives the result as a custom tool's answer: Otis calls, the app answers, Otis goes on. The native `web_fetch` leaves Otis's tool list.

Why: full control over the context window, and no PDF ever reaches Otis.

Two native tools stay, each with its reason, said here once:

- `code_execution` computes on what Otis already has and brings nothing in from outside, so the seam does not govern it. It is one of Otis's tools to truth, checking math among other things, and it has never been an issue.
- `web_search` brings in results the app cannot read: `title`, `url`, `page_age` and a sealed `encrypted_content`. The app's hands could hold nothing in them, and no PDF comes through them.

## Decided

- What crosses the seam looks to Otis like the native tool it replaces, in name, input and result shape, as far as the API lets it.
- The custom fetch tool's tool name is `web_fetch`. The API accepts a custom tool of that name when no native `web_fetch` is in the request, with and without `strict`: `anthropic_experiments/custom_tool_named_web_fetch/`.
- No PDF reaches Otis. The rule is said once in Otis's prose, by Wally. The code enforces it without restating it. The manual tells the person, in Wally's words.
- The app's result for a PDF source is one sentence, `is_error`: "PDF content detected."
- A fetched page comes in whole. `max_content_tokens` is not set.
- The fourth kind of `flow_stream` is `web_page`, key: the URL. It uses the same fetch as the fetch tool and adds the koan.
- The meeting carries no web tool. Meet-Otis is offline, as the documents describe it.
- `web_page` is gated on online mode. With the online realm not coupled into the turn, it gives one sentence, "Online mode is off.", and no koan. Coupled, never bare, by every door.
- The URL guard the native tool had is rebuilt app-side: a URL is fetched only when it stands verbatim in the conversation so far, in the person's text or an earlier tool result. Otherwise one sentence, "That URL is not in the conversation." One check, both doors.
- The app's fetching call sends the thinking configuration and the reasoning effort Otis's own turn sends.
- A moved fetch pair keeps its `srvtoolu_` id. The API accepts the moved shape beside the conversation turn's tools and beside the meeting's tools with no web tool: `anthropic_experiments/moved_fetch_pair_replay/`.

## Steps

1. [x] **The fetch tool.** A custom tool named `web_fetch`. Input: the URL. Dispatch: one `call_model` call on the selected Otis model with the native `web_fetch` among its tools and the URL in the request text. Result: the page text from `source.data`. The API key reaches the bundle the way `ruse_generator_tool_bundle` receives it in `run_conversation_turn`.
2. [x] **The seam.** One function: a `web_fetch_tool_result` block in, the page text or "PDF content detected." out. A fetch error gives one sentence per error code. The fetch tool and `flow_stream` both call it.
3. [x] **`web_page`.** Added to `flow_stream_kinds` and to `evaluate_flow_stream`. The handler calls the fetch, then `followed_by_koan`. The call keeps its shape.
4. [x] **The online realm.** `build_online_coupled_bundle` couples the realm's ground rules with the custom fetch tool and the native `web_search`. The realm's prose gets its no-PDF line, by Wally.
5. [x] **Documentation.** `documentation/otis/prompt_composition.md`: the tool bundles, the realm section, the flow streaming section. `documentation/Terminology.md`: the kinds of flow streaming, the fetch tool. `documentation/platform/model_providers.md`: the native tools. `documentation/Otis_Manual.md`: the person's line, by Wally.
6. [x] **Tests.** For the four kinds of `flow_stream`, the fetch tool and the seam. There are none for the three built kinds today. The tests are organised one per documentation file, and `prompt_composition.md` has no test file yet.
7. [x] **The upgrade path.** Stored turns from before this build hold native fetch pairs, a `server_tool_use` named `web_fetch` and its `web_fetch_tool_result`, and the API rejects their replay beside the custom tool: `anthropic_experiments/old_transcript_beside_custom_web_fetch/`. The database version rises by one, and the upgrade handler moves every stored turn once: the pair becomes a `tool_use` named `web_fetch` with the same id and input, and a `tool_result` for that id with the page through the seam, so a PDF's bytes become the four words. The handler halts and writes nothing on a turn it cannot read. Replay stays exactly as stored.
8. [x] **The update with a version raise.** A release that leaves the database version alone arrives silently: a reload is the new version, and a "what's new" line says so calmly. A release that raises the database version asks once: a few lines about what changes, one button, "Now", no cancel. The button makes the Backup the app already makes, as a download, the person's own copy. Then the database opens at the new version and the handler runs. Underneath, the handler copies every record it changes, unchanged, into a store named for the old version, inside its own transaction, as the net under the ritual. The restore of a Backup runs the same move as the handler. Nothing promises more than a browser can keep: the backup is the person's duty, the app helps within reasonable limits.
9. [x] **The cache header.** `index.html` and `otis_server_version.json` go out unhashed, and nothing tells the browser to ask again. A `.htaccess` beside them, the host is Apache, sends `Cache-Control: no-cache` for those two files, so every fresh load is the current build and the hashed files keep their long cache. `Tasks/Notes/otis_2_update.md` decided it; this step does it, in `public/` so the build carries it into `dist/`. The in-app update check the note also decided is not built: it serves only a tab kept open for days, and that case is let go. Terminology's Update entry then says what the code does: a new release arrives with the next load of the page.

10. [ ] **The weekday and the backfill.** The message timestamp block carries the local weekday in English after the ISO stamp, `<message_timestamp>2026-10-17T10:00+02:00 Saturday</message_timestamp>`, written by the app from the date it holds, never computed by the model. Turns stored before the block existed have none, and nothing adds one on read; the version 2 handler gives each such turn's user message the block it would have had, rendered from the turn's `created_at` in the browser's zone at upgrade time. A message already carrying the block is left as it is. The legend's sentence about the block is Wally's to extend by one clause.

## Open

- `release_words`, the release's own lines in the update notice, is a placeholder in all three catalogs. Wally, per release.
- Whether this ships as 2.2, or inside 2.1. Wally.

## Out of scope

- Where the native tools run and who runs them.
- The S-side migration.
- Everything the hard rule does not name.
