# Data and storage

What the app stores, where, and what happens when it cannot be read: the decisions that span several files.

## Where things are kept

Everything the app stores stays in the browser: small values in localStorage, the rest in IndexedDB, both under the prefix `otis_dio_`.
No server holds a copy, so a person's data exists in their browser and in the backups they make.

## The storage seam

Personal data is read and written through one layer, the storage seam in `src/storage/seam/`.
It validates a structured value on each read and on each write, so a value is written in a shape it reads back in.
A string preference is typed at its call site and resolved on read.
The Backup restore, the diagnostics log and the console helpers stand outside the seam on purpose: the restore replaces the stores whole in one transaction after the seam's validators have read the archive, and the other two hold no personal data.

## Unreadable stored values

A vaulted value that is present and cannot be read halts the application: it writes nothing and shows the storage failure notice, so a person's data is not overwritten to make the app run.
An unvaulted value that is missing or malformed reads as its default.
Which values are vaulted is the vault map's to say, `data_vaulting_map.md`.

## The database version

The personal data database opens at `database_version`, which rises only when a stored shape changes.
Stored data of an earlier version receives the upgrade handler of each version above it, in the version-change transaction, so a move lands whole with the new version or not at all.
A version without a handler refuses the stored data: nothing changes, and the application shows the database upgrade notice.
A record a handler cannot read or move halts the update like a vault halt, the new version and the handler's stores included.

## A version raise

The version check runs before anything opens the database (`pass_database_version_check`).
It reads the stored version through an open that creates nothing, so a fresh install and a current install go straight on.
A stored version below the build's shows the update notice and waits for its one button, Now.
Now makes the Backup from the database at its stored version, so the archive holds the records as the earlier build stored them and no handler has touched them.
Only then is the database opened at the new version, where the handlers run; a Backup that fails halts the start with nothing written.
Each step is one entry of the diagnostics log, headed `version check`.

## A Backup of an earlier version

A Backup names the database version its records were read at.
The restore moves an archive of an earlier version into the shape of the build's version: the archive step of each version above it runs on the archive, as the upgrade handler of that version runs on the stores (`upgrade_archived_state`).
An archive written before the Backup named its version counts as version 1.
An archive of a later version, or one that needs a version without an archive step, is refused, and nothing changes.
