# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into a milestone file and leaves this list.


## Multi Tab

After we have finished the "data loss protection" refactor, we should think about what happens when multiple tabs are opened.
Ideally, we would find a way that Otis ever onyl start in one tab, since "parallel usage" would exactly undermine one of the core Ideas of Otis.


## Restoring archive on initial load

When using the button to restore from archive on the initial first-load screen (basically a config page), the archive is loaded but the user "stays" on that page after the reload is complet. Ideally, we could forward them somehow to the users page after they entered a key (since after an archive restore, i think the most logical action is to select the user that wants to chat now).


## Privacy

personal data must never reach the logs!


### Feature: "strip personal data"
This will strip (as the name suggests) any **direct** personal data, meaning chat contents and notebook values. It will **not** change any structure. All it does it set the critical strings to "___redacted___".
The exact list of redacted key is to be specified.


## Date cap
A simple datetime picker that filters the log and only shows log entries **after** the selected datetime. Ideally we would set it to "the last 24h" (calculating from current local time). The user can always change it.

These are applied dynamically, the underlying log does not change due to these!

## page routing flow

we have to rethink the page routing again, when most features are settel.

#### User deletion

I the deleted user is the active user, redirect to the Users page after successful deletion.


# Otis search tool (done?)

I had two conversations now testing the Otis internal conversation search tool and both times it said that the conversation was "cut off mid-sentence" and that not the whole answer from Otis was stored. Do we apply any kind of cap in the search tool?


## The Backup restore refuses a malformed unvaulted value

Found on 2026-10-14, when `folded_categories` and `expert_world_ids` got their fallback. `JSON_entry_validators` in `src/backup/archive_validation.ts` holds both keys, so `assert_archived_state_valid` refuses a whole Backup whose entry of either key is malformed, while the live read falls back to the default. Decide whether the restore falls back the same way or keeps refusing.

## A fallback is not always logged

The vault map says a malformed unvaulted value logs its fallback once per entry and page load. The preferences read through `read_string_preference` do; `cache_enabled`, `cache_TTL`, `otis_model`, `otis_reasoning_effort` and `model_selection_revealed` in `src/storage/technical_config_storage.ts`, and `onboarding_completion_flag` in `src/storage/onboarding_completion_flag_store.ts`, fall back and log nothing.

## Stored keys missing from the vault map

`anthropic_api_key`, `API_key_removal_flag` and `logging_enabled` are stored by the code and absent from `Tasks/Notes/data_vaulting_map.md`. By the map's rule that vaulted is the default they would be vaulted; the code halts on none of them. The map decides.
