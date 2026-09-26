# Warning icon

A draft of what is known so far. Not a plan.

## Terms

- Default — the value an unvaulted value starts with on a fresh install.
- Fallback — the event of reading an unvaulted value that is present but not recognised by the build as its default. It is the unvaulted counterpart of the vault halt: a vaulted value that is present and cannot be read halts the application, and an unvaulted one falls back.
- Warning icon — the icon that tells the person a fallback happened. It is a warning and not an error, because a fallback is by design not an error from the person's point of view. It is an icon because it is something to click.

An absent value is the state of a fresh install. It is no fallback and shows no warning icon.

The files use "fallback" today for the value itself (`Tasks/Notes/data_vaulting_map.md`) and "default" for the same value (`documentation/platform/data_and_storage.md`, Preferences). With the distinction above, "default" is the value and "fallback" is the event.

## What exists today

- A string preference that is present but not recognised reads as its default and writes one entry to the diagnostics log, `preference · <key>`, which quotes the stored value in full and names the default it read as, once per entry and page load (`documentation/platform/data_and_storage.md`, Preferences).
- The reads in `src/storage/technical_config_storage.ts` answer the default for a stored string they do not recognise and log nothing.
- No read writes the default back. The stored value stays until the next write of that value.

## The icon

- Shown over every page while at least one fallback happened in the current page load.
- Placement is open. The four corners hold the fixed actions.

## The dialog

- A click on the icon opens a dialog that asks the person, politely, to report the text in its text box.
- The text box holds a report in human-readable markdown: per fallback, the key, the stored value verbatim, and the default it was read as, plus whatever context turns out to be needed.
- A "Copy" button copies the report. The text in the box can also be selected and copied by hand.
- The dialog names no destination. An email address may follow later.
- The dialog does not lead to the diagnostics log.

## Lifetime

- The default is not written back. The stored value stays, so the fallback repeats on every page load and the icon shows until the person chooses that value again. That write is the fix.
- A later build that recognises the stored value, for example through a resolver alias as in `Tasks/Notes/data_vaulting_map.md`, "Unvaulted in practice: language", ends the fallback without any action of the person, because the value is still stored.
- Drift in unvaulted values cannot accumulate unnoticed: every fallback is visible and reportable.

## Open

- The placement of the icon.
- The context the report carries beyond the key, the stored value, and the default.
- The wording of the dialog, in every catalog.
- Whether the reads in `src/storage/technical_config_storage.ts` take part.
- The statements in `documentation/Otis_Manual.md` that describe the icon and quote the dialog's sentences verbatim, since Otis must be able to explain what the app does to a person.
- The wording of "fallback" in `Tasks/Notes/data_vaulting_map.md`, which the distinction between default and fallback changes.
