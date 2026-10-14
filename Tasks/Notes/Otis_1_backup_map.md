# Otis 1 Backup map

The layout of an Otis 1 Backup and what the converter does with each part. Derived from the Otis 1 writers at the upload commits `8874c87` and `f59986d`, the second being the commit the tag `otis_1` marks, read on 2026-10-08. The subject is the Backup, the converter's only input: the persisted storage minus the entries an Otis 1 Backup leaves out. The Otis 2 side is cited from `src/` of this repository at the same date.

Between the two uploads nothing under `src/storage/` or `src/backup/` changed; the uploads differ in values only, listed under The two uploads.

## The archive

Written by `build_backup_archive` (`src/backup/backup_archive.ts` at the tag), the same layout Otis 2 writes:

- `manifest.json` — `format` is `OTIS_backup`, `format_version` is 1, `created_at` an ISO string.
- `local_storage.json` — key to raw string, every localStorage key with the prefix `thinking_machines.` except `thinking_machines.anthropic_api_key`.
- `indexed_db/<store>.json` — every record of the object store, as JSON; a Blob inside a record is replaced by `{ "OTIS_blob_reference": "blobs/<index>.<extension>", "media_type": "<type>" }`.
- `blobs/<index>.<extension>` — the Blob's bytes.

The blob reference key and the directory names are identical in Otis 2, so `parse_backup_archive` of Otis 2 reads an Otis 1 archive into `Persisted_state` with the Blobs rehydrated. An Otis 1 Backup is recognised by `format_version` 1 once Otis 2 writes 2, and confirmed by the roster entry among its localStorage entries.

Not in the archive: the API key, the log database `thinking_machines_log`, and `thinking_machines.onboarding_user_id`, which lives in sessionStorage.

## localStorage entries

### `thinking_machines.users`, the roster

A JSON array of `Stored_user` (`src/storage/user_store.ts` at the tag). One record per Otis 1 user; a record with `username` `""` is an onboarding left unfinished before the name step.

- `user_id` — the key every per-user record carries. Used to select the picked record's data; written nowhere in Otis 2.
- `username` — the label of the pick. Not carried: Otis 2 has no name. Named in the conversion notice.
- `language` — `"english"`, `"deutsch"`, `"espanol"` or `null`. Carried to `otis_dio_language`; `null` writes no entry, so Otis 2 reads its default.
- `theme` — `"light"`, `"dark"`, `"pastel_rose"`, `"pastel_bleu"`, `"black_on_white"`, `"white_on_black"` or `null`; a record written under the first upload can hold `"pastel"`. Carried to `otis_dio_theme`; `"pastel"` is carried as `"pastel_rose"`, the id it was renamed to; `null` writes no entry.
- `visual_representation` — `"soki"`, `"hypa"`, `"anacron"`, `"none"` or `null`. Carried to `otis_dio_visual_representation`; `null` writes no entry.
- `reading_font`, `code_font`, `font_size` — ids of `src/fonts/font_catalog.ts`, identical in both generations, or `null`. Carried to `otis_dio_reading_font`, `otis_dio_code_font`, `otis_dio_font_size`; `null` writes no entry.
- `expert_world_ids` — an array of world ids. Carried to `otis_dio_expert_world_ids` as a JSON array when it holds an id; an empty array writes no entry, which is what Otis 2 writes for the same state.
- `watch_time_by_world` — world id to milliseconds. Not carried: Otis 2 keeps no watch time. Not named in the conversion notice: the person never saw this value.
- `blank_screen_color` — a colour string or `null`. Carried to `otis_dio_blank_screen_color`; `null` writes no entry. Otis 2 reads a value outside `#rrggbb` lowercase as its default.
- `wide_column`, `prompt_box_maximized` — booleans. Carried to `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` as `"true"` or `"false"`.

The other records of the roster are deleted. The conversion notice names the usernames left behind.

### `thinking_machines.current_user_id`

The id of the Otis 1 user last active. Ignored: the pick decides.

### `thinking_machines.session_state.<user_id>`

A JSON object per user (`src/storage/session_state_store.ts` at the tag), each field optional: `active_conversation_id`, `turn_draft`, `onboarding_resume_step`, `folded_category_ids`. Only the picked user's entry is read; the others are deleted.

- `active_conversation_id` — the conversation open at the last visit. Ignored: Otis 2 opens Home after a restore.
- `turn_draft` — the prompt text typed and not sent. Not carried: Otis 2 keeps a draft per conversation and this one belongs to none. Named in the conversion notice when it is not empty, with its text.
- `onboarding_resume_step` — one of `visual_representation`, `welcome`, `meet_otis` while the onboarding is unfinished (`src/initial_route.ts` at the tag). Decides the completion flag: when the field holds one of these, the onboarding is unfinished and `otis_dio_onboarding_resume_step` is carried; otherwise `otis_dio_onboarding_completion_flag` is written as `"true"`, since Otis 1 shows Home to a named user without a resumable step. Whether Otis 2 names the steps the same way is checked in the converter step.
- `folded_category_ids` — the ids of the folded categories. Carried to `otis_dio_folded_categories` as a JSON array when it holds an id.

### `thinking_machines.usage_records`

A JSON array of `Usage_record` (`src/storage/usage_records_store.ts` at the tag): `recorded_at`, `purpose`, `conversation_id?`, `round`, `model`, `message_id`, `usage`. The shape of Otis 2's `Usage_record` is the same. Carried whole to `otis_dio_usage_records`: the records carry no `user_id`, so the ledger of a Backup with several Otis 1 users holds the usage of all of them. The records pass `validate_usage_record` of Otis 2 in the restore's ordinary validation, like every converted record; one that does not refuses the archive with the record and the field named, and nothing is changed.

### The technical configuration

`thinking_machines.cache_enabled`, `thinking_machines.cache_TTL`, `thinking_machines.otis_model`, `thinking_machines.otis_reasoning_effort`, `thinking_machines.model_selection_revealed`: raw strings (`src/storage/technical_config_storage.ts` at the tag). Carried to the same names under the prefix `otis_dio_`, values unchanged. Otis 2 reads a model id or an effort it does not offer as its default, so a value from an older model list is harmless.

## Object stores

The database `thinking_machines` (`src/storage/indexed_db.ts` at the tag) holds the stores below, the same names as `otis_dio_personal_data`. Every per-user store carries `user_id` in its records; the converter takes the picked user's records and deletes `user_id` from each.

### `conversations`

`Stored_conversation` (`src/storage/conversation_store.ts` at the tag): `conversation_id`, `user_id`, `intent_id`, `created_at`, `conversation_opening`, `turns`, and the taxonomy fields `title?`, `summary?`, `category_id?`, `sorted_at?`. Otis 2's record is the same without `user_id`.

`Stored_turn` at the tag: `turn_id`, `intent_id`, `user_prompt`, `turn_status`, `created_at`, `send_attempt_count?`, `resolved_status?`, `messages?`, `message_id?` (a string or `null`). Otis 2's `Stored_turn` is `turn_id`, `intent_id`, `user_prompt`, `turn_status`, `created_at`, `messages`, `message_id`, with `turn_status` one of `ready_to_reveal` and `complete`, `messages` an array and `message_id` a string.

- A turn with `turn_status` `awaiting_reply` never received its reply. Deleted and counted in the conversion notice, per conversation.
- A turn with `resolved_status` ended in a failure; its transcript holds no complete reply. Deleted and counted in the conversion notice, per conversation.
- A turn without `messages`, or with `message_id` `null` or absent, cannot be an Otis 2 turn. Deleted and counted the same way.
- `send_attempt_count` is deleted from the turns kept.
- A conversation whose turns are all deleted is kept with no turns.
- `intent_id`: the intents at the tag are `clouds_in_the_sky`, `discuss`, `help_with_this_place`, `interests`, `learn_about`, `on_your_mind`, `soundscape`, `talked_about`; Otis 2 has no `clouds_in_the_sky`, and `src/pages/conversation_page.ts` shows a conversation of an intent it does not know as unrecoverable. The converter replaces an intent id Otis 2 does not know with `discuss` and names the conversation in the conversion notice; the opening message keeps the original question verbatim.

### `conversation_categories`

`Stored_conversation_category` at the tag: `category_id`, `user_id`, `name`, `created_at`. Otis 2: the same without `user_id`; `name` must not be empty. The picked user's categories, `user_id` deleted.

### `notebooks`

`Stored_notebook` at the tag: `user_id`, `pages` (title to markdown), keyed by `user_id`. Otis 2: `notebook_id` with the one value `"notebook"`, `pages`. The picked user's notebook becomes the one notebook; no notebook writes no record.

### `person_information`

`Stored_person_information` at the tag: `user_id`, `content`, keyed by `user_id`. Otis 2: `person_information_id` with the one value `"person_information"`, `content`. The picked user's record becomes the one record.

### `meetings`

`Stored_meeting` at the tag: `user_id`, `meeting_kind` (`"meet_otis"`), `wrapped`, `created_at`, `turns`, keyed by `user_id` and `meeting_kind`. `Stored_meeting_turn` at the tag: `turn_id`, `user_message`, `wraps`, `created_at`, `messages?`, `message_id?` (a string or `null`). Otis 2 keys the meeting by `meeting_kind` alone and requires `messages` and a string `message_id` on every turn.

- The picked user's meeting becomes the one meeting, `user_id` deleted.
- A meeting turn without `messages` or with `message_id` `null` or absent is deleted without a line in the conversion notice: the person never saw it answered.

### `custom_styles`

`Stored_custom_style` at the tag: `style_id`, `user_id`, `world_id`, `display_name`, `created_at`, `image_blob`, `settings`. Otis 2: the same without `user_id`, plus an optional `hotkey`. The picked user's styles, `user_id` deleted, no `hotkey`.

### `tool_results`

`Stored_tool_result` at the tag: `turn_id`, `tool_use_id`, `tool_name`, `result`, where `result` is `{ outcome: "ok", record }` or `{ outcome: "error", status?, detail? }`. Otis 2 requires `status` and `detail` on an error outcome. The records carry no `user_id`.

- Kept are the records whose `turn_id` belongs to a turn kept in a kept conversation; the others are deleted without a line in the conversion notice, since their turns are already counted there or belong to another user.
- An error outcome without `status` or `detail` gets `""` for the missing field.
- Whether Otis 2 has a renderer for every `tool_name` Otis 1 wrote is checked in the converter step.

## The two uploads

- The theme id `pastel` of the first upload is `pastel_rose` in the second, which added `pastel_bleu`. A `Stored_user.theme` of `"pastel"` is carried as `"pastel_rose"`.
- The default model moved from `claude-sonnet-5` to `claude-opus-5` and the default effort from `low` to `high`. Defaults are not stored; a stored `thinking_machines.otis_model` holds what the person selected, and a usage record holds the model id the request used. Neither needs a change.
- The storage and backup code is identical in both uploads (`git diff --stat 8874c87 f59986d`).

## Ignored

- `thinking_machines.current_user_id` and the session state's `active_conversation_id`: pointers, replaced by the pick and by Home.
- The manifest's `format_version`, read for the recognition only; the database version of Otis 1 is not in the archive.

## What the conversion notice names

- The username of the picked Otis 1 user record, which Otis 2 does not keep.
- The usernames of the Otis 1 user records left behind.
- The draft text not sent, with its text.
- Per conversation: the number of turns deleted, and why, never answered or ended in a failure.
- Per conversation: an intent replaced by `discuss`, with the original id.

## Checked for the converter

- An intent id Otis 2 does not know makes the conversation page unrecoverable (`src/pages/conversation_page.ts`), so the converter replaces it.
- Otis 2 resumes the onboarding steps `appearance`, `visual_representation`, `welcome` and `meet_otis` (`src/storage/onboarding_resume_step_store.ts`); the Otis 1 steps are among them, so `otis_dio_onboarding_resume_step` carries the Otis 1 value.
- A tool result whose `tool_name` has no renderer renders nothing (`src/otis/tool_entry_registry.ts`), so the tool names need no check.
- The shelf reads the folded ids as a list to match against its categories (`src/pages/home_page.ts`); an id without a category matches nothing.
