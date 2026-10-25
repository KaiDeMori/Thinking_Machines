# Update check: repository facts

## A. The client version
- Constant `otis_client_version_VQXZKJ`, file `src/otis_version/otis_client_version.ts`, value `"2.1"`.
- Importers: `src/pages/technical_config_page.ts` and `src/otis_version/otis_server_version_plugin.ts`. No others, no test.
- `render_technical_config_page` shows it as the last line, through `client_version_line`.

## B. `otis_server_version.json`
- Writer: `otis_server_version_plugin`, registered in `vite.config.ts`, `apply: "build"`, emitted in `generateBundle`.
- Content, from `read_otis_server_version`: `otis_version` (the constant), `commit_hash` (`git rev-parse HEAD`), `working_tree_held_uncommitted_changes` (`git status --porcelain` not empty).
- Place: root of `dist/`, beside `index.html`, fixed name. Existing copy: "2.1", built 2026-10-15, flag false.
- Readers: none, in `src/`, `tests/`, `scripts/` or elsewhere. Only documents and the plugin name it.
- The only `fetch(` in `src/` is the dev-only log POST in `src/diagnostics/file_log.ts`.

## C. File names and caching
- `base` is `"./"`. `vite.config.ts` sets no output naming, `headers` or `preview`.
- Hashed: all of `dist/assets/` (JS, CSS, fonts, AVIF), such as `main-BoGLjSML.js`.
- Not hashed: `index.html`, `otis_server_version.json`, `Otis_Manual.html`, favicons, `open_graph_card*.jpg`.
- `dist/index.html` references the hashed files and has no cache tag.
- `documentation/platform/technology.md`, Delivering an update: "a new version arrives with the next load of the page". `Tasks/Notes/otis_2_update.md`: "The caching headers of `index.html` are in scope; the host is Apache and serves `.htaccess` files."
- Not found: `.htaccess`, server config, `Cache-Control`, cache meta tag, service worker, web app manifest. `cache: "no-store"` appears only in `otis_2_update.md`. `manifest.json` in `src/backup/backup_archive.ts` is the Backup's.
- Deploy: no script. `.vscode/sftp.json` (gitignored; login values not copied), profile "Dist" for `./dist`. `Welcome.md`: releases go up by hand. The decided symlink script does not exist.

## D. Start and periodic work
`src/main.ts`, in order:
1. `await become_the_one_tab` (Web Locks; a second tab stops here).
2. Installers: console, logging, hotkeys, `register_bundled_fonts`, the two halts, `install_native_fetch_pair_upgrade_handler`.
3. In `try`: `await pass_database_version_check`, `load_custom_styles`, `create_navigate`, `navigate(determine_initial_route())`.
4. Console helpers.

- `pass_database_version_check` compares stored and built `database_version` (now 1), not Otis versions. It shows the update notice when stored is lower and logs via `log_version_check_event`.
- `create_navigate` has one caller in `src/`. `navigate` renders in place. The one `location.reload` follows a completed restore (`src/backup/restore_backup_control.ts`).
- Periodic: no `setInterval` in `src/`. In app code, each `setTimeout` is a single delay. `requestAnimationFrame` loops belong to the thinking visuals. No `visibilitychange`, online or offline listener.

## E. `Tasks/Notes/otis_2_update.md`
Closed 2026-09-25.

> Update check: every transition, a navigation the person starts with a click or a key, starts a fetch of `otis_server_version.json` with `cache: "no-store"` in the background, without delaying the navigation. Client version below server version is an update, and the running code stores the backup in `otis_dio_backups`; equal is no update; above is ignored. A malformed file reads as no update and is written to the diagnostics log; a failed fetch reads as no update and is not logged, since being offline is ordinary.

> ... The update lands one transition after the check that found it; there is no timer, no idle rule ...

Not in `src/`: the update check, the reload, `otis_dio_backups`.

Skipped: `.realm.md` and `.intent.md` files under `otis/`.
