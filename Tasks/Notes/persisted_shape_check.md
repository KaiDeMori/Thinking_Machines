# Persisted-shape check: Otis 1 against Otis 2

The result of the workflow `persisted_shape_check` on 2026-09-25, verified against the code by the main model. The terms follow `Tasks/Notes/update_and_migration.md`, chapter Terms.

## Inputs

- Otis 2: HEAD, commit `6ac11a1`.
- Otis 1 was uploaded twice: commit `8874c87` (2026-09-20 09:33) and commit `f59986d` (2026-09-21 11:26). The server carries `f59986d`.
- The workflow compared the window from `2c46951` (2026-09-19 12:52) to `2dd70c7` (2026-09-20 23:52) with HEAD, since the upload commits were not known when it ran. `8874c87` lies inside the window, and no finding depends on the position within it. Between `2dd70c7` and `f59986d`, only the UI strings, the site metadata, and the theme catalog change in `src/`; no writer of stored data changes.
- The storage seam and its validators do not exist at either upload commit. Otis 1 reads stored data with casts and, in places, with fallbacks. The stored shape is what Otis 1's writers produce.

## Result

- Nothing halts. Otis 2's validators accept every shape Otis 1 writes.
- Two stored shapes differ from what Otis 2 reads:
  - the session state field `turn_draft`, changed after Otis 1, which Otis 2 drops;
  - the theme id `pastel`, changed between the two uploads of Otis 1, which the second upload and Otis 2 both resolve to `light`.
- Two behaviours changed on shapes Otis 1 writes, both by decision:
  - a turn at `awaiting_reply` is removed instead of resumed;
  - an unwrapped meeting is discarded instead of resumed.
- The Otis 1 backup archives of 2026-09-24 restore under Otis 2.

## Findings

### Session state field `turn_draft`

- Otis 1: the prompt box keeps its unsent text in `thinking_machines.session_state.<user_id>`, field `turn_draft`, one text per user (`save_turn_draft` in `src/storage/session_state_store.ts`, called by `autosave_draft` in `src/pages/prompt_box.ts`). The text is saved after an input pause and removed on Send, on Home (`src/ui/fixed_actions.ts`), and when the box is emptied.
- Otis 2: `Stored_session_state` has no `turn_draft`, and `validate_stored_session_state` does not name it, so the validated entry lacks it. The prompt box restores from `thinking_machines.unsent_prompts.<user_id>` (`src/storage/unsent_prompt_store.ts`), which Otis 1 never writes.
- Effect: `field_dropped`. The unsent text is not shown under Otis 2, and the next write to the session state entry through `mutate_JSON_entry` removes it from storage, for example setting or clearing the active-conversation pointer or folding a category.
- Occurs for a tester who left text unsent in the prompt box and did not go Home afterwards.
- The unknown-field hard failure would halt on such an entry.

### Theme id `pastel`

- Otis 1, first upload `8874c87`: `theme_option_lines` in `src/theme/theme_application.ts` offers `light`, `dark`, `pastel`, `black_on_white`, and `white_on_black`, and the appearance controls store the chosen id in `Stored_user.theme`.
- Otis 1, second upload `f59986d`: `pastel` became `pastel_rose` with the same palette in `src/styles/theme_tokens.css`, and `pastel_bleu` was added. HEAD has the same catalog.
- `validate_stored_user` accepts `"pastel"` as a string. `resolve_theme_id` does not find it in `theme_ids` and returns `light`, both in `apply_current_user_theme` and on the appearance controls.
- Effect: `identifier_defaulted`. A tester who chose the pastel theme under the first upload sees the light theme. This holds since the second upload and does not change with Otis 2. The stored value stays `"pastel"` until the person chooses a theme again.

### Turns at `awaiting_reply`

- Otis 1: Send stores the turn at once with `turn_status: "awaiting_reply"` and without `messages`. The next load of that conversation resumes it (`resume_unfinished_turn` in `src/pages/conversation_page.ts`, at most `max_send_attempts` sends).
- Otis 2: opening the conversation removes every turn at `awaiting_reply`, together with its `tool_results` rows (`remove_awaiting_reply_turns` in `src/storage/conversation_store.ts`). This is the documented behaviour (`documentation/platform/data_and_storage.md`, Data model). `validate_stored_turn` accepts the shape; nothing halts.
- Effect: the prompt of such a turn is deleted instead of answered.
- Occurs for a conversation whose last Otis 1 turn was interrupted by a reload, a closed tab, or a crash, and which was not opened again under Otis 1, since opening it there resumes the turn.

### Unwrapped meetings

- Otis 1: the meet-Otis step stores a meeting turn at Send and resumes the pending turn on the next load of the step (`initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts`).
- Otis 2: loading the step discards an unwrapped meeting together with that user's notebook and person information, in one transaction (`discard_unwrapped_meeting` in `src/storage/unwrapped_meeting_discard.ts`). This is the documented behaviour (`documentation/onboarding/meet_otis.md`). The rule for "wrapped" is the same on both sides: the `wrapped` flag, or a turn that wraps and carries `messages` (`is_meeting_wrapped` in `src/storage/meeting_store.ts`).
- Effect: the meeting restarts from the beginning, and what it wrote is removed.
- Occurs only for a user whose meet-Otis step was left unfinished under Otis 1. A user who finished onboarding never enters the step again.

### Backup archives

- The format name `OTIS_backup`, the format version 1, the file layout, the Blob references, and the set of object stores are the same in Otis 1 and Otis 2.
- Otis 2 adds `assert_archived_state_valid` (`src/backup/archive_validation.ts`) before the overwrite question. It runs the same validators as the live read path, and they accept every Otis 1 shape, so no Otis 1 archive is refused. The agent's classification `archive_refused` describes the mechanism, one failing record refuses the whole archive, not an Otis 1 case.
- A restore writes the archived records unchanged. Restored Otis 1 data therefore carries `turn_draft` and `"pastel"` exactly as the live data does.

## Coverage

- Four areas, each compared by one Sonnet agent with read-only git access and verified by a second Sonnet agent that also re-checked the surfaces reported without discrepancy: IndexedDB records; localStorage and sessionStorage entries; stored identifiers; backup archives with the database opener.
- An Opus critic enumerated every stored surface on both sides and found one uncovered group: the `thinking_machines_log` database and the dev gallery's `thinking_visuals_gallery/…` keys. Both were compared and classified `absorbed`; both are outside the persisted state.
- The main model checked, against the code on both sides:
  - the user roster, including every caller that writes a user field;
  - the conversation and turn writers, including `to_stored_reply_status`;
  - the stored interfaces of the notebook, person information, meeting, custom style, tool result, usage record, and conversation category stores, which are identical apart from the new optional `hotkey` on `Stored_custom_style`;
  - the object-store set and the database version, which is 1 on both sides;
  - the archive manifest;
  - all four findings above.
- The agents changed no file and left the repository unchanged.

## Consequences for Otis 2

- The upgrade from Otis 1 to Otis 2 is not a no-op: it deletes `turn_draft`. `"pastel"` is not migrated; it resolves to the fallback (`Tasks/Notes/update_and_migration.md`, Decisions).
- The unknown-field hard failure halts on an Otis 1 session state entry that carries `turn_draft`, unless the upgrade handles the field first.
- The upgrade path for archives has to apply the same handling, because a restore writes the archived records unchanged.
