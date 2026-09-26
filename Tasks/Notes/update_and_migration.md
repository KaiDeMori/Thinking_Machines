# Otis update — notes

Working notes for the update discussion. Nothing here is a plan.

## Terms

- Otis 1 — the first release, uploaded twice: commit `8874c87` on 2026-09-20 and commit `f59986d` on 2026-09-21. The server carries `f59986d`. Every version number it stores is 1: `database_version`, `backup_format_version`, and `log_database_version`.
- Otis 2 — the release under design: every change made after Otis 1, plus the stability work these notes decide.
- These notes name releases only as "Otis 1" and "Otis 2". Relative terms such as "next release" or "this release" are not used. In code the version is the plain integer.
- Persisted state — what `Persisted_state` (`src/backup/backup_archive.ts`) holds: the app's localStorage entries (`local_storage`) and every object store of the `thinking_machines` database (`object_stores`). Its scope is the backup's scope. Outside it, and named by key when they matter: `thinking_machines.anthropic_api_key`, `thinking_machines.API_key_removal_flag`, `thinking_machines.onboarding_user_id` in sessionStorage, the `thinking_machines_log` database, `otis_logging_enabled`, and the dev gallery's keys.
- Backup — the zip archive of the persisted state that `build_backup_archive` produces, wherever it is stored: downloaded as a file, or stored in the IndexedDB database `thinking_machines_OTIS_backups`. A backup is a backup in either place; no compound term distinguishes them, and the word "snapshot" is not used for either.
- Vaulted, unvaulted — defined in `Tasks/Notes/data_vaulting_map.md`.
- Server version — the Otis version in `otis_server_version.json` on the server. Full name "otis server version", used where "server" alone is ambiguous.
- Client version — the Otis version of the code running in this browser: "Otis on this client has version X". Full name "otis client version", used where "client" alone is ambiguous, for example beside the Anthropic SDK client or the API's client tools.
- There is one version number. No stored version exists beside it: the database carries the client version of the Otis that last opened it, and the upgrade handler receives it as IndexedDB's `oldVersion`.
- Transition — a navigation the person starts with a click or a key. A navigation the app starts itself is not a transition.

## Scope

- The paramount goal for Otis 2 is the stability of the persisted state and its versioning. Otis 2 has no release date and goes out when it is ready; a release that would be rushed does not go out.
- No release went out after Otis 1, so the persisted-shape check compares the two upload commits of Otis 1 with HEAD.
- Otis 2 carries the first migration, from Otis 1 to Otis 2, with one step: delete `turn_draft` from every session state entry (`Tasks/Notes/persisted_shape_check.md`). Every further migration of stored shapes gets its own milestone when a shape change needs it.
- `documentation/misc/otis_update_ideas.md` is up for discussion as a whole.
- The privacy of stored values quoted in failure messages and in the diagnostics log is out of scope; it belongs to a separate feature.
- Otis 2 makes statements in `documentation/` wrong, among them `platform/technology.md` (Static-client constraint: no version number, no update prompt) and `platform/data_and_storage.md` (Schema versions and breaking changes; Unreadable stored data; Backup and restore). The documentation is written after the code.
- The update conversation of `documentation/misc/otis_update_ideas.md` — the "An update?" intent, its tool, the Update Information Page, and the per-user flag — is out of scope for Otis 2. It gets its own session and planning once the basis stands. `otis_server_version.json` stays in scope, since the update check reads it.

## Facts

The Facts describe Otis 1 and the code before Otis 2. Several of them are resolved by the Decisions; where a Fact and a Decision disagree, the Decision describes Otis 2.

### Update delivery

- An open tab runs the build it loaded until it is reloaded. A tab opened before an upload runs the previous build beside a tab that runs the new one, and both read and write the same localStorage and the same `thinking_machines` database.
- The upload writes files one at a time, so a page load during the upload can receive a mix of old and new files.
- An open tab fetches assets after its initial load: the bundled fonts on first use (`src/fonts/bundled_fonts.ts`) and the scene images when a page shows them (`src/visual_representation/visual_representation_scene_image.ts`). Both carry content-hashed URLs, so deleting the previous build's assets from the server leaves such a tab without those fonts and images.
- No module in `src/` uses a dynamic `import(`, so an open tab fetches no script after its initial load.
- `documentation/platform/technology.md` requires the host to serve `*.html` with `Cache-Control: no-cache`. No file in `public/` sets that header.
- Vite has no runtime update mechanism. `vite-plugin-pwa` with `registerType: 'prompt'` generates a service worker that downloads a new build in the background and holds it in the waiting state until the running page activates it.

### Version numbers in Otis 1

- `open_thinking_machines_database` refuses every existing database stored at a version other than the one the build opens, and the application halts. Moving `database_version` off 1 therefore needs at least a no-op upgrade path.
- `read_manifest` (`src/backup/backup_archive.ts`) accepts an archive only when its `format_version` equals `backup_format_version`. The testers' backups of 2026-09-24 are Otis 1 archives with format version 1, so Otis 2 restores them only with a no-op upgrade path for archives.

### What the storage seam covers

- A record the running build cannot read halts the application before anything is written (`documentation/platform/data_and_storage.md`, Unreadable stored data).
- A build that opens `database_version` 1 on an Otis 1 database runs no upgrade handler.

### What the storage seam does not cover

- Unknown fields are dropped. Every validator constructs the record field by field (for example `validate_stored_user` in `src/storage/user_store.ts`), so a field the running build does not know is absent from the validated record. `mutate_record` (`src/storage/seam/database_seam.ts`) and `mutate_JSON_entry` write the validated record back, so the field is gone after the next read-modify-write, and nothing halts.
- A stored identifier whose catalog no longer contains it passes the validator as a string. The theme resolver falls back to light for an unknown theme id (`documentation/platform/technology.md`, Theming). The other catalogs (worlds, intents, fonts, models) are not yet checked.
- A string entry in `src/storage/technical_config_storage.ts` that the build does not recognise reads as the default.

### Two builds side by side

- The older build drops the fields the newer build added (What the storage seam does not cover). `add_watch_time` rewrites the whole user roster, so one watched visual in the old tab drops such a field for every user.
- When the database version moves, the old tab's next open fails with `VersionError` and shows the notice for stored data from a later version (`src/database_upgrade_notice.ts`), whose text states that this cannot arise.
- Every seam operation opens its own connection and closes it afterwards, so an old tab rarely holds a connection that blocks an upgrade.

### Browser storage eviction

- Site storage is best-effort by default. Chromium evicts whole sites under storage pressure. `navigator.storage.persist()` requests an exemption; the app does not call it.
- Safari deletes a site's script-writable storage after seven days of Safari use without interaction with that site. Not investigated further, by decision.
- Only a backup written to the file system protects against eviction.

## Decisions

- The caching headers of `index.html` are in scope. The host is Apache and serves `.htaccess` files.
- The update latch is a boot gate in `src/main.ts`, not `vite-plugin-pwa`: full control, no dependency on a plugin, and nothing the plugin does that the app cannot do itself. The boot gate runs on a page load only: one the person starts (opening Otis, a reload, a browser start) or the reload at a transition after an update check found an update.
- Every update stores a backup in `thinking_machines_OTIS_backups`.
- `thinking_machines_OTIS_backups` is a separate IndexedDB database outside the persisted state, holding each backup as a `Blob` in its one object store, `backup_entries`. The store name follows `log_entries` in `thinking_machines_log`, the other separate database with one store, a fixed count, and the oldest deleted first.
  - The name states what the database holds and no trigger, so it stays correct if something other than an update ever stores a backup. It matches the backup format name `OTIS_backup` (`backup_format_name` in `src/backup/backup_archive.ts`) and the download filename prefix.
  - The existing backup code builds each backup (`read_all_object_stores`, `read_backed_up_local_storage`, `build_backup_archive`). The boot gate reads the old data through a versionless open, before the database is opened at the new version.
  - The person gets no restore for these backups; they exist to recover data by hand. A console snippet reads a `Blob` and hands it to the browser as a download, and the downloaded file restores through the Backup and restore page like any other backup.
  - The last five backups are kept: storing a sixth deletes the oldest, in the same transaction, so a failed write deletes nothing.
  - Like every in-browser store, the database shares the site's quota and its eviction, so it protects against a defective migration, not against eviction.
- Every update offers a backup to the file system in a dialog. A checkbox on a Configuration page switches the dialog on and off.
- Otis has one version number. The separate numbers per database and per archive format do not continue.
- The fold: `database_version`, `log_database_version`, and `backup_format_version` fold into the one version number in Otis 2 (Version numbers in Otis 1).
- The IndexedDB version is the Otis version, so it moves with every release and the upgrade handler runs on every update. With the multi-tab guard, a database version above the client version reaches an Otis 2 tab only when an older build was freshly loaded on a machine that ran a newer one, so the notice for stored data from a later version (`src/database_upgrade_notice.ts`) keeps its text. An Otis 1 tab open during the upgrade to Otis 2 meets `VersionError` and shows the Otis 1 notice.
- A rollback to an older build halts every person who has opened the newer one, because their database is at the newer version. A fix is therefore always a new, higher version, never an older build.
- Unknown fields are a hard failure: a field no validator knows means a validator or a migration was not updated, or a newer build wrote the record. The seam detects it generically, without editing each validator: it compares the raw record with the validated record recursively, and a key present in the raw record but absent from the validated one is unknown. The comparison works because the validators construct field by field and pass the SDK's `messages` through untouched. It is switched on only after the persisted-shape check has shown that HEAD's validators construct every field Otis 1 can have written; otherwise every tester halts at the first Otis 2 page load.
- The log database opens at the Otis version, and its upgrade handler clears the store: a log is obsolete once a new version arrives. The update writes its own log entries after the clearing, so they survive.
- The version number lives in one constant in its own module under `src/`. The database opener, the log database opener, the backup manifest, the boot gate, and the update check import it, and the build writes `otis_server_version.json` from it. `package.json` does not carry it, since its `version` field is a semver string.
- The build also writes the commit hash it was built from into `otis_server_version.json`, and records when the working tree held uncommitted changes. The file therefore states which commit the server runs, and no manual marker on the uploaded commit is needed.
- Shape document per version: `documentation/platform/persisted_state_shapes/otis_<n>.md` (`otis_1.md`, `otis_2.md`), listed in `documentation/INDEX.md` as one folder entry. One file per Otis version describing every shape of the persisted state, so a diff between two files shows a shape change. It is generated from the `Stored_*` interfaces, the localStorage keys, and `create_object_stores`, and a check fails a build whose generated shapes differ from the file of its own version. The generator produces `otis_1.md` from the Otis 1 commit; the persisted-shape check supplies the comparison it has to show.
- Every stored value is vaulted or unvaulted; the map, the rules, and the fallbacks are `Tasks/Notes/data_vaulting_map.md`. A halt over a value the person re-creates with one choice would stop a conversation for a cosmetic reason.
- The theme id `"pastel"` is not migrated. A theme is not irreplaceable user data: an unknown theme id resolves to the fallback of `resolve_theme_id`, and the person picks a theme again.
- The migration from Otis 1 to Otis 2 deletes `turn_draft` from every session state entry, in the live data and in every restored Otis 1 archive. Otis 2 no longer uses the field, and the unknown-field hard failure would halt on it.
- Multi-tab guard: Otis refuses a second tab, through the Web Locks API. It ships in Otis 2, at high priority; the implementation belongs to a separate session. Until Otis 2 ships, the multi-tab case is ignored; the testers can be asked to close every other tab. A tab running a build without the guard never takes the lock, so an Otis 1 tab is never refused and never refuses. The lock is taken before the first database open, so a refused tab never upgrades the database.
- Otis requests persistent storage with `navigator.storage.persist()`. Chromium answers from its own signals without asking; Firefox shows its own permission prompt, which is accepted: the benefit outweighs one click. The prompt is something the app does to the person, so `documentation/Otis_Manual.md` describes it. The request is not a guarantee; the protection against eviction stays the backup written to the file system.
  - Every boot requests it again while `navigator.storage.persisted()` answers false: the permission is the one thing worth asking for repeatedly. In Chromium a repeated request is silent and catches a refusal that later turns into a grant. Whether Firefox asks again after a refusal is the browser's decision.
- Atomic deploy: a symlink swap, run as a bash script over SSH. The previous build's `assets/` folder is copied into the new release folder before the swap.
- Update check: every transition starts a fetch of `otis_server_version.json` with `cache: "no-store"`, in the background, without delaying the navigation. It compares the server version with the client version:
  - Client version below server version: an update. The running code stores a backup in `thinking_machines_OTIS_backups` in the background.
  - Client version equal to server version: no update.
  - Client version above server version: ignored.
  - A malformed file or an unparsable version reads as no update and is written to the diagnostics log. A failed fetch reads as no update and is not logged, since being offline is ordinary.
- Reload at a transition: once an update check has found an update, the next transition reloads the page instead of navigating, when all of these hold:
  - The transition leads to Home or into an existing conversation. The router keeps the route in memory, not in the URL, so after a reload `determine_initial_route` picks the page from stored state, and these two targets are the ones it reproduces.
  - No turn is running (the registry of `start_conversation_turn`). A turn keeps running across navigation, and a reload during it loses the billed reply, which no server keeps. This condition comes first.
  - The backup the update check started has been written; the reload waits for it.
- What leaving a page does runs before the reload. The watch-time add of a shown visual runs only when the visual is disposed (`tear_down_visual` in `thinking_visual_overlay.ts`), and a reload alone drops it. The unsent prompt is saved on `pagehide`.
- The update lands one transition after the check that found it. There is no timer, no idle rule, and no time-of-day rule, and the decision is never handed to the person.
- An Otis 1 tab has no update check, so the update from Otis 1 to Otis 2 depends on a page load the person starts.

## Open

- Unique-name guard for the version constant. The constant that holds the client version carries a random suffix, `otis_client_version_VQXZKJ`, so its name exists nowhere else: not in `src/`, not in the documentation, and not in any conversation. Any place the name appears is certainly this constant.
  - A text test in the style of `tests/storage/seam_boundary.test.ts` reads every file under `src/` and enforces two things: the constant is defined exactly once, in its own module, and only an allowlist of importing files references it.
  - The constant is never written at runtime. Its value changes only by hand, at a release.
  - What it guards against: a reference to the constant from a file outside the allowlist, and a second definition of it, both the typical result of a person's or an agent's "let me just quickly fix this". Everything else is out of scope.

