# An Otis 1 Backup is restored

## Purpose

Verifies the step "The restore path" of `Milestones/otis_1_backup_restore.milestone.md`: a Backup written by Otis 1 is recognised on the Backup and restore page, the person picks the Otis 1 user record when the roster holds several, reads the conversion notice, answers the overwrite question, and finds the picked user's data in Otis 2 with nothing of Otis 1's own keys left in storage.

## Preconditions

- The dev server (`npm run dev`) in Firefox or Chrome, with an API key stored.
- One Backup made in Otis 1, at its own address, through its Backup and restore page. The person knows, for the Otis 1 user they will pick: the username, roughly how many conversations it has, the title of one taxonomized conversation, and the theme and language it used.
- The state is any state: the restore replaces everything, and the clean-up restores nothing.

## Steps

1. On `Home`, open `Configuration → Backup and restore`. Expected: the button `Restore from a backup file…` under `Restore`.
2. Press it and pick the Otis 1 Backup. Expected, when the Backup holds several named Otis 1 users: the question `This backup comes from Proto-Otis and holds several people. Whose data should be restored?`, one button per username, and `Cancel`; the status line is empty. With one named user, the question is skipped and step 3's notice appears at once.
3. Press the username. Expected: the heading `This backup comes from Proto-Otis. Not carried over:` with a list whose first line names the username, then one line per other username, then a line per conversation with turns that never received a reply or ended in a failure, if any; under the list, `Continue` and `Cancel`.
4. Press `Continue`. Expected: the browser's overwrite question with the Backup's date, and the notice still on the page behind it.
5. Confirm. Expected: the page reloads to `Home`, and the shelf shows the picked user's conversations with their categories and titles; the known title is among them.
6. Open the known conversation. Expected: the conversation page shows its last turn, with no notice about an unrecognised intent. Return to `Home`.
7. Open the browser console and paste `Tasks/the_human_tests/otis_1_backup_restore/the_restore_path/an_otis_1_backup_is_restored/inspect.js`. Expected: one line beginning with `OTIS_1_RESTORE_PROBE inspect`, whose JSON holds `record_counts` with a `conversations` count matching the shelf, `thinking_machines_key_count` 0, `onboarding_completion_flag` `"true"`, and `theme` and `language` with the ids the Otis 1 user used.
8. Open `Configuration → Appearance`. Expected: the theme and the language shown are the Otis 1 user's.

## What to report

- The lines of the notice from step 3, as shown.
- The `OTIS_1_RESTORE_PROBE inspect` line from step 7, whole.
- One sentence on step 5 and step 6: whether the shelf and the known conversation looked as they did in Otis 1.

The session model expects every key in `otis_dio_keys` to start with `otis_dio_`, `thinking_machines_key_count` to be 0, `intent_ids` to hold no `clouds_in_the_sky`, `turn_counts` to hold no turn the notice counted as deleted, and `meeting_wrapped` true for a user who finished the onboarding in Otis 1.

## Clean-up

Nothing to restore. The restored data is the state of this browser from now on; a tabula rasa, or another restore, replaces it.
