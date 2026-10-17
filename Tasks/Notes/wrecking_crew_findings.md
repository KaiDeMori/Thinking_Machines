# Findings for the Otis builders

Moved from the scratchpad on 2026-10-13, so it outlives it. What the test reviews found and the builders have not yet answered. An answered finding is deleted; the tests and the code are its record.

## Gap: Meet Otis keeps stored person information

`initialize_meet_otis_step` writes the empty person information record only when `read_person_information()` answers null. No test asserts that arriving at Meet Otis keeps person information that is already stored, and `person_information` is vaulted.

## Gap: the Restore offer waits for the personal data check

`render_technical_config` gates `build_restore_backup_control` on `is_any_personal_data_stored`, so the Restore a backup offer appears only once the check has answered "nothing stored". No test holds the check pending or renders the page with personal data stored. A test would hold the mocked check pending and assert no `h1` and no `restore_from_file` button, then resolve it `true` and assert the page shows without the button.
