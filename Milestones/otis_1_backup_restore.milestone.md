# Otis 1 Backup restore

A person restores a Backup made in Otis 1 the way they restore any Backup: the page recognises it, asks which Otis 1 user record to take when the roster holds several, shows what is not carried across, and asks the overwrite question. In the code, one converter module turns the parsed Otis 1 archive into Otis 2 records, which pass the validators and the ordinary restore path unchanged.

## Terminology

- Otis 1 Backup — a backup archive written by Otis 1: `format_version` 1 in its manifest and the entry `thinking_machines.users` among its localStorage entries.
- Roster, `thinking_machines.users` — the localStorage entry of an Otis 1 Backup that holds the Otis 1 user records.
- Otis 1 user record, `Stored_user` — one entry of the roster: `user_id`, `username`, and the person's preferences.
- Converter, `convert_from_otis_1_backup` — the pure function from a parsed Otis 1 Backup and the picked Otis 1 user record to Otis 2 records and the conversion notice.
- Conversion notice, `conversion_notice` — the text shown to the person before the overwrite question, naming everything the converter does not carry across.
- Otis 1 Backup map — `Tasks/Notes/Otis_1_backup_map.md`, the record of the layout of an Otis 1 Backup and of what the converter does with each part.

## Facts

- `parse_backup_archive` (`src/backup/backup_archive.ts`) accepts a manifest with `format` equal to `backup_format_name`, which is `OTIS_backup`, and `format_version` equal to `backup_format_version`, which is 1, and raises `Backup_format_version_error` for any other number.
- `restore_from_backup_file` (`src/backup/restore_backup.ts`) parses the archive, runs `assert_store_sets_match` and `assert_archived_state_valid`, asks `confirm_overwrite` with the archive's creation time, and then runs `replace_all_object_stores` and `replace_backed_up_local_storage`.
- `assert_archived_state_valid` (`src/backup/archive_validation.ts`) runs each archived record through its store's validator and each archived JSON entry with a validator, `usage_records`, `expert_world_ids` and `folded_categories`, through its own; an archived localStorage entry without a validator passes.
- `read_backed_up_local_storage` and `replace_backed_up_local_storage` (`src/backup/persisted_state_transfer.ts`) take the localStorage keys with the prefix `otis_dio_` and leave the API key, its removal flag, the logging flag and the gallery keys out of the archive and untouched by a restore.
- Otis 1, at the tag `otis_1`, writes the same archive layout: `src/backup/backup_archive.ts` at that tag carries `backup_format_name` `OTIS_backup` and `backup_format_version` 1. An Otis 1 Backup passes `parse_backup_archive` today.
- The Otis 1 database `thinking_machines` (`src/storage/indexed_db.ts` at the tag `otis_1`) holds the same object store names as `otis_dio_personal_data`, so an Otis 1 Backup passes `assert_store_sets_match` today. The key paths differ: at the tag, `notebooks` and `person_information` are keyed by `user_id` and `meetings` by `user_id` and `meeting_kind`; `conversations`, `conversation_categories` and `custom_styles` carry `user_id` with an index `by_user`. In Otis 2 the keys are `notebook_id`, `person_information_id` and `meeting_kind`, and no record carries `user_id`. An Otis 1 Backup is refused by the validators in `assert_archived_state_valid` today.
- The Otis 1 Backup takes the localStorage keys with the prefix `thinking_machines.` except the API key, and the whole database, all Otis 1 user records together (`src/backup/persistence_sweep.ts` at the tag `otis_1`). The roster is `thinking_machines.users`, an array of `Stored_user` (`src/storage/user_store.ts` at the tag): `user_id`, `username`, `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `watch_time_by_world`, `blank_screen_color`, `wide_column`, `prompt_box_maximized`. `thinking_machines.current_user_id` names the current Otis 1 user record.
- Otis 1 was uploaded from the commits `8874c87` and `f59986d`, the second being the commit the tag `otis_1` marks; a value written under the first upload stays stored under the second (`Tasks/Notes/Otis_2_journeymap.md`, Step 6).
- The restore at first startup is the section `Restore a backup` of the Technical configuration page, present while Otis stores nothing in this browser but the settings of that page (`documentation/Otis_Manual.md`, Technical configuration); after the first startup, the restore is `Configuration → Backup and restore`.
- The manual states that an archive made by a different version of Otis is refused (`documentation/Otis_Manual.md`, Backup and restore).
- The update path of `Tasks/Notes/otis_2_update.md` is not built: `src/` holds no `otis_client_version_VQXZKJ`, and `backup_format_version` is a constant of `src/backup/backup_archive.ts`.

## Decisions

- Otis 2 writes `backup_format_version` 2, because the shapes of the records are part of the format and they changed with Otis 2. An archive of format version 1 is handed to the converter; any other version is refused as today.
- The converter requires the roster among the archive's localStorage entries and refuses an archive of format version 1 without it with a plain sentence, so that an archive Otis 2 wrote before the version moved is refused instead of converted.
- The converter is a pure function: a parsed archive and the picked Otis 1 user record in, Otis 2 `Persisted_state` and the conversion notice out, without storage and without the DOM.
- The converted state runs through the ordinary restore path unchanged: the store-set check, the validators, the overwrite question, the one transaction. A converter defect is refused by the validators before anything is written.
- When the roster holds more than one Otis 1 user record with a `username`, the person picks one. Otis 1 user records without a `username` are dropped.
- Everything the converter does not carry across is named in the conversion notice, which the person reads before the overwrite question. This is the highest priority of restoring an Otis 1 Backup. The exception is what the person never saw in Otis 1: the watch time per world, and a meeting turn that never received its reply. Both are deleted without a line.
- The whole Otis 1 usage ledger is carried across, because Otis 1 usage records carry no `user_id`.
- No API key crosses: an Otis 1 Backup holds none, and the person enters their API key in Otis 2.
- Otis 1 exists in one module of Otis 2, the converter. The Otis 1 shapes that Otis 1 no longer writes, such as `awaiting_reply` turns and `resolved_status` turns, are handled there.
- The Otis 1 Backup map is derived from the Otis 1 writers at both upload commits and lives in `Tasks/Notes/Otis_1_backup_map.md`, beside `Tasks/Notes/data_vaulting_map.md`, because the Otis 1 checkout at `../Otis_1` is deleted after this milestone and `documentation/` mentions Otis 1 once, where data crosses.
- The converter is verified against the Otis 1 checkout at `../Otis_1`, at the tag `otis_1`.
- The line of `Tasks/Notes/otis_2_update.md` that lets the restore read `backup_format_version` to recognise an Otis 1 Backup holds as written, under the first decision of this milestone.
- Accepted: Otis 2 does not learn that restored notes and turns were written by Otis 1.
- Accepted: the map covers the shapes of the two uploads and nothing written before the first.
- This milestone runs without a sequence of agents: the main model writes the map, builds the converter and the restore path, and verifies with `tsc` and the build. The user's exception for this milestone, because the test suite does not exist.

## Open decisions

- none.

## Out of scope

- The dedicated first-startup page that offers a restore or a fresh start (`Tasks/Notes/Otis_2_journeymap.md`, First startup): the restore stays where it is, on the Technical configuration page while nothing is stored and on Backup and restore afterwards.
- The update path of Otis 2 (`Tasks/Notes/otis_2_update.md`): the version constant, the upgrade handlers, the stored backups. This milestone moves `backup_format_version` and nothing else of it.
- An Otis 2 archive of format version 1 written before this milestone: refused by the converter's roster check; before the release, no Otis 2 data has to be kept.
- The Otis 1 application: unchanged, never released again.
- Documents: an Otis 1 turn carries no `document` block, so the converter has nothing to convert there.

## Steps

### The Otis 1 Backup map

State: `built`. Plan: none.

`Tasks/Notes/Otis_1_backup_map.md` records the layout of an Otis 1 Backup: each localStorage entry and each object store the archive holds, the shape of each record, where the two uploads differ, and what each part means.

- Each part of the map says what the converter does with it: carried across as which Otis 2 record or entry, dropped and named in the conversion notice, or ignored, as the three version numbers are.
- The map is derived from the Otis 1 writers at the commits `8874c87` and `f59986d` and decides nothing about Otis 2 shapes.
- The map is the input of the converter step.

### The converter

State: `built`. Plan: none.

`src/backup/otis_1_converter.ts` holds `convert_from_otis_1_backup` and the reading of the roster; the module is the one place in Otis 2 that knows an Otis 1 shape.

- `parse_backup_archive` accepts format versions 1 and 2 and reports which one the archive carries; the restore hands a version-1 state to the converter.
- The converter checks the roster, converts the records of the picked Otis 1 user record and the whole usage ledger, maps the preferences of the Otis 1 user record onto Otis 2's localStorage entries where Otis 2 has the preference, and names everything else in the conversion notice.
- The converter's output is run through `assert_store_sets_match` and `assert_archived_state_valid` by the restore, as any archive is.
- A conversation whose `intent_id` Otis 2 does not know continues as `discuss`, and the conversion notice names the conversation and the question it continues from, because the conversation page shows an unknown intent as unrecoverable and the opening message keeps the original question verbatim. The original id travels in the notice's data and is not shown, since the person never saw an id. At the tag `otis_1` the one such intent is `clouds_in_the_sky`.
- Documentation: `documentation/platform/data_and_storage.md`, Restoring an Otis 1 Backup.

### The restore path

State: `built`. Plan: none.

The section `Restore a backup` of the Technical configuration page and the page Backup and restore take an Otis 1 Backup: the pick when the roster holds several named Otis 1 user records, the conversion notice, then the overwrite question and the ordinary restore.

- The page lists the named Otis 1 user records; the person's pick starts the conversion.
- The conversion notice stands on the page above the overwrite question.
- The catalogs get the strings of the pick and of the notice in English, German, and Spanish.
- Documentation: `documentation/Otis_Manual.md`, Backup and restore. `documentation/experience/application_flow.md` is unchanged: the control sits where it sat, and a second mention of Otis 1 under `documentation/` would break the one-mention rule.

### Test reconciliation

State: `built`. Plan: none.

The test suite does not exist (`documentation/platform/technology.md`, Testing), so this step is `tsc` and `npm run build` without errors, and the human test of the restore path, `Tasks/the_human_tests/otis_1_backup_restore/the_restore_path/an_otis_1_backup_is_restored/test.md`: the user restores an Otis 1 Backup of their own in the browser, picks the Otis 1 user record, reads the conversion notice, and finds the conversations on the shelf.
