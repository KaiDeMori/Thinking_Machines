# Otis 2 update — notes

Working notes for the update of Otis 2. Nothing here is a plan, and the work follows the architectural basis.

## The concept

Otis 2 updates in place. A new build arrives at the same path, `https://peopleoftheprompt.org/Otis_Dio/`, under the same storage prefix, `otis_dio_`, and when a release changes a stored shape or a localStorage key, its upgrade handler moves the stored data with it. Otis 1 data is outside this concept: it enters Otis 2 only through the restore of an Otis 1 Backup (`Tasks/Notes/Otis_2_journeymap.md`, The Backup as the only route from Otis 1).

## Decisions

Closed in discussion on 2026-09-25.

- Otis has one version number. The version numbers per database and per archive format, `database_version`, `log_database_version`, and `backup_format_version`, fold into it.
- The version number lives in one constant in its own module under `src/`, `otis_client_version_VQXZKJ`. The random suffix makes the name exist nowhere else, so any place the name appears is certainly this constant. The database opener, the log database opener, the backup manifest, the boot gate, and the update check import it. `package.json` does not carry it, since its `version` field is a semver string.
- A text check in the style of the seam boundary check enforces that the constant is defined exactly once, in its own module, and that only an allowlist of files imports it. That is all it guards against.
- The build writes `otis_server_version.json` from the constant, together with the commit hash it was built from and whether the working tree held uncommitted changes, so the file states which commit the server runs.
- The IndexedDB version is the Otis version, so it moves with every release and the upgrade handler runs on every update. A rollback to an older build halts every person who has opened the newer one, so a fix is always a new, higher version, never an older build.
- The log database opens at the Otis version, and its upgrade handler clears the store: a log is obsolete once a new version arrives. The update writes its own log entries after the clearing.
- Unknown fields are a hard failure: a field no validator knows means a validator or an upgrade handler was not updated, or a newer build wrote the record. The seam detects it generically, by comparing the raw record with the validated record recursively; the validators construct field by field and pass the SDK's `messages` through untouched.
- The update latch is a boot gate in `src/main.ts`. It runs on a page load only: one the person starts, or the reload at a transition after an update check found an update.
- Every update stores a backup in `otis_dio_backups`, a separate IndexedDB database outside the persisted state, holding each backup as a `Blob` in its one object store, `backup_entries`. The last five are kept; storing a sixth deletes the oldest in the same transaction, so a failed write deletes nothing. The person gets no restore for these backups; they exist to recover data by hand, through a console snippet that hands a `Blob` to the browser as a download. Like every in-browser store, the database shares the site's quota and eviction, so it protects against a defective upgrade, not against eviction.
- Every update offers a backup to the file system in a dialog. A checkbox on a Configuration page switches the dialog on and off.
- Update check: every transition, a navigation the person starts with a click or a key, starts a fetch of `otis_server_version.json` with `cache: "no-store"` in the background, without delaying the navigation. Client version below server version is an update, and the running code stores the backup in `otis_dio_backups`; equal is no update; above is ignored. A malformed file reads as no update and is written to the diagnostics log; a failed fetch reads as no update and is not logged, since being offline is ordinary.
- Reload at a transition: once an update check has found an update, the next transition reloads the page instead of navigating, when the transition leads to Home or into an existing conversation, no turn is running, and the backup has been written. What leaving a page does runs before the reload. The update lands one transition after the check that found it; there is no timer, no idle rule, and the decision is never handed to the person.
- Multi-tab guard: Otis refuses a second tab, through the Web Locks API. The lock is taken before the first database open, so a refused tab never upgrades the database.
- Otis requests persistent storage with `navigator.storage.persist()` on every boot while `navigator.storage.persisted()` answers false. Chromium answers from its own signals; Firefox shows its own permission prompt, which is something the app does to the person, so `documentation/Otis_Manual.md` describes it. The request is not a guarantee; the protection against eviction stays the backup written to the file system.
- Atomic deploy: a symlink swap, run as a bash script over SSH. The previous build's `assets/` folder is copied into the new release folder before the swap, so an open tab that fetches a font or a scene image after the upload still finds it. The caching headers of `index.html` are in scope; the host is Apache and serves `.htaccess` files.
- Shape document per version: `documentation/platform/persisted_state_shapes/otis_<n>.md`, one file per Otis version describing every shape of the persisted state, generated from the `Stored_*` interfaces, the localStorage keys, and `create_object_stores`, so a diff between two files shows a shape change. A check fails a build whose generated shapes differ from the file of its own version.
- Every stored value is vaulted or unvaulted; the map, the rules, and the fallbacks are `Tasks/Notes/data_vaulting_map.md`.
