# One install, one person

One install of Otis 2 belongs to one person: there are no users, no username, and no Users page, and onboarding runs once per install. In the code, every storage key and database name carries the storage prefix `otis_dio_`, every value in localStorage has its own entry, no stored record, key, or identifier refers to a user, and the working title appears in no file of the repository.

## Terminology

- Working title — the name "Thinking Machines", in any spelling and letter case: `thinking_machines`, `Thinking_Machines`, `Thinking Machines`, `thinking-machines`, `ThinkingMachines`.

## Open decisions

- [OPEN] How the tests are written anew. Blocks: Test reconciliation. The test files that asserted or built on a stored shape nothing writes, or were in doubt, were deleted on 2026-09-27, not edited; git holds them.
- [OPEN] Which lines of `Tasks/Notes/update_and_migration.md` and `Tasks/Notes/persisted_shape_check.md` receive `[OBSOLETE]`. Both hold lines about Otis 1 and the code before Otis 2 without `[OBSOLETE]`, for example the Facts of `update_and_migration.md`, which cite `validate_stored_user` in `src/storage/user_store.ts`, a file that does not exist.

## Steps

### The storage prefix

State: `built`. Plan: `Tasks/the_storage_prefix.md`.

Every storage key and database name carries `otis_dio_`, and the working title is deleted from the repository. Documented in `documentation/platform/data_and_storage.md`, localStorage, IndexedDB, The storage seam, and What the backup holds.

### One entry per stored value

State: `built`. Plan: `Tasks/one_entry_per_stored_value.md`.

The ten preferences, the watch time, the three values of the session state, and each unsent prompt live in their own localStorage entries. Documented in `documentation/platform/data_and_storage.md`, localStorage, Preferences, and Unreadable stored data.

### The database without users

State: `built`. Plan: `Tasks/the_database_without_users.md`.

`user_id` is deleted from every record, key, and index of the personal data database, and no store function takes a user id. Documented in `documentation/platform/data_and_storage.md`, IndexedDB, The storage seam, and Data model; `documentation/otis/notebook.md`; `documentation/otis/prompt_composition.md`, The conversation; and `documentation/experience/custom_styles_plan.md`.

### Onboarding without users

State: `built`. Plan: `Tasks/onboarding_without_users.md`.

Onboarding runs once per install, ends with the onboarding completion flag, and knows no user; every part of the removed user is deleted. Documented in `documentation/onboarding/onboarding.md`; `documentation/onboarding/meet_otis.md`; `documentation/experience/application_flow.md`, The whole journey, Pages and the router, and Fixed actions and inline controls; `documentation/platform/data_and_storage.md`, localStorage, Unreadable stored data, Data model, and Backup and restore; and `documentation/Otis_Manual.md`.

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone. Documented in `documentation/platform/data_and_storage.md`, The storage seam.

- The step owns two asserted behaviours of its own: the seam boundary check fails on `open_personal_data_database` outside the seam and its allowlist, and the working title leaves `tests/`.
- No test writes `otis_dio_users`, `otis_dio_current_user_id`, a `user_id` field, or a key or database name that carries the working title into storage as test data, because no code reads them. For example, the deletion of the readability check at boot is asserted with a malformed `otis_dio_folded_categories`, which only Home reads.
- There is no absence check for the working title or the identifiers of the removed user in `tests/`, because a test for the working title would contain the working title. At Verification, the main model searches `tests/` once for both.
