# Imaginer update check: facts

## a) Where, and which files
- Imaginer is at `C:/Users/devboese/Documents/_dev/Imaginer`.
- Fetch, compare, update flow: `version_manager.js` (`get_version_config`, `check_and_show_update_message`, `compare_versions`, `versioned_url`).
- Last-seen version: `version_manager.js` (`VERSION_STORAGE_KEY`).
- Modal: `components/version_message_modal.js` (class `version_message_modal`).
- Release messages: `version_messages/version_<x.y.z>.html`, mapped by `history` in `version.json`.
- Re-fetch: `cache_refresh_manager.js` (`refresh_application_cache`), list in `cache_manifest.json`.
- Also read: `app.js` (caller), `feature_docs/cache_refresh.md`, `tools/check/check_manifest.mjs`, `components/config_dialog/config_dialog.js` (`refresh_cache_button`).
- No `.realm.md` or `.intent.md` file found in the folder.

## b) Fetch past the cache
- Quoted from `get_version_config`: `fetch("version.json", { cache: "no-cache" })`.
- Relative URL, no query string, no headers. Only the cache mode.
- No header config file at the folder top level. `feature_docs/cache_refresh.md` recommends `Cache-Control: no-cache` for `index.html`, `version.json`, `cache_manifest.json`.

## c) Last-seen version
- `localStorage` key `imaginer_app_version`, holding the `version` string of `version.json` (now `"1.14"`).
- No version constant in the client code (searched). `CURRENT_VERSION` is set from the fetched file.
- `compare_versions(current_app_version, normalized_previous_version)`: `normalized_previous_version` is the stored value or `"0"`. Split on ".", `parseInt` per segment, missing segment is 0, returns 1, -1 or 0.
- `is_new_version`: result is not 0, so a server older than the stored version counts too.
- `should_refresh_cache`: a stored version exists and the result is 1.

## d) Server ahead, in order
1. `config.history[current_app_version]` gives the message path.
2. `version_message_modal.open` fetches `versioned_url(version_html_path)` and injects the `<body>` of that static HTML file.
3. Only button: "Close" (`version_message_close_btn`). A click on the overlay also closes.
4. Closing runs the callback: `finalize_oobe`, then `imaginer_app_version` is stored, before any refresh.
5. `should_refresh_cache` false (first run, or server not ahead): modal closes, nothing more.
6. Otherwise: close disabled, status "Refreshing cache..." replaces the message, then `refresh_application_cache`: `fetch(CACHE_MANIFEST_PATH, { cache: "reload" })` (`"cache_manifest.json"`), then each URL in turn with `fetch(url, { cache: "reload" })`. 93 manifest entries; `build_refresh_urls` yields 173 URLs (counted from the file; `.html`, `.js`, `.md` entries also with `?v=<version>`). Failures are collected and shown by `alert`; the flow continues.
7. `refresh_models()` from `model_fetcher.js` (calls `https://api.openai.com/v1/models`). Failure only logs a warning.
8. Status "Reloading...", then `location.reload()`.

## e) When it runs
- Once per page load: `await check_and_show_update_message()` in the `DOMContentLoaded` handler of `app.js`, its only call site. Skipped when `is_redirecting` is set (intro).
- Not while the app is open. Searched the folder (not `.git`, `*.min.js`) for `setInterval`, `visibilitychange`, focus and online listeners, `serviceWorker`, Cache API. Only hit: `start_placeholder_timer_if_needed` in `components/gallery.js`, unrelated.
- Manual path: `refresh_cache_button` runs `refresh_application_cache`, then `location.reload()`.

## f) Not transferable to hashed names and a build
- `versioned_url`: `?v=<version>` on dynamic imports and fetches. Static imports and `index.html` tags use plain names.
- `cache_manifest.json`: hand-kept list of source paths. `tools/check/check_manifest.mjs` flags a file loaded without a version query that is not listed, "or returning users keep a stale copy".
- `build_refresh_urls` and `VERSIONED_EXTENSIONS` assume plain source paths.
- The running code carries no version. The comparison is `version.json` against `imaginer_app_version`, written when the modal closes.
- `refresh_models` and `finalize_oobe` are Imaginer-specific.
