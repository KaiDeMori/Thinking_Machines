## Otis 2 — devices and input methods, from the code in `src`

### Platform

Otis 2 is a browser-based single-page app. `src/main.ts` wires up routing, storage, fonts, and hotkeys directly against `document`/`window`; there's no Electron, Capacitor, or other native-shell code anywhere in `src`. It runs wherever a modern browser runs — the code makes no attempt to distinguish "the app" from "the browser tab."

### Devices: responsive, not device-branched

The code doesn't branch on device type (no `userAgent`/`isMobile`/`isIOS` checks in the app itself — the only such patterns turn up in dev-lab experiments and diagnostics tooling, not the shipped app). Instead, layout adapts by viewport width:

- `#app.app-wide` and the "wide column" preference (`ui/column_width.ts`, `styles/app.css`) widen the reading column above a `min-width: 56rem` breakpoint — narrower viewports (phone/tablet portrait) get the default measured column.
- The same `56rem` breakpoint reappears in `styles/home.css`, `styles/appearance_controls.css`, and `manual.css`, so the "wide vs. narrow" split is consistent across pages.
- `html { scrollbar-gutter: stable }` reserves a gutter so the layout doesn't shift when a scrollbar appears/disappears — a desktop-with-mouse concern more than a touch one.

There's no `100dvh`/`100svh` or `env(safe-area-inset-*)` anywhere in `src`, so the app hasn't done bespoke handling for mobile browser chrome (address bar collapse, notches).

### Input methods

**Keyboard.** `input_shortcuts.ts` (`install_submit_shortcuts`) is the core: typing in the prompt box, Enter submits a single-line field, Ctrl/Cmd+Enter submits a multi-line `<textarea>`, and Ctrl/Cmd+Enter also works "from anywhere" on the page via a `send_button_disabled` check, unless a `dialog[open]` is capturing focus. IME composition is explicitly respected (`event.isComposing` gates every shortcut), so composed-input keyboards aren't broken by the send/hotkey logic. Beyond sending, keyboard drives:

- `model_selection_hotkey.ts` — Ctrl/Cmd+Shift+L toggles the model-selection section.
- `diagnostics/log_export_overlay.ts` — Ctrl/Cmd+Shift+F opens the diagnostics log overlay; Escape closes it.
- `thinking_visuals/thinking_visual_hotkeys.ts` — single letter/digit hotkeys (`b`, `c`, `f`, `t`, `g`, `n`, `w`, …) pick a "thinking visual" world/style directly, each also reachable by clicking its button on the "shelf" (`thinking_visual_shelf.ts`), with the hotkey letter shown underlined in the caption.
- Escape also un-maximizes the prompt box (`pages/prompt_box.ts`).

Every Ctrl-based shortcut checks `ctrlKey || metaKey`, so Cmd stands in for Ctrl on macOS throughout — this is stated explicitly in comments in three separate files.

**Pointer (mouse and touch).** Buttons, the theme/appearance pickers, and the thinking-visual shelf are plain click targets. `ui/dual_range_input.ts` (the two-thumb range slider used in technical configuration) explicitly wires both `mousedown` and `touchstart` alongside `input`/`focus`, so it's built to work with a mouse or a finger. General `:hover` styling (`button:hover:not(:disabled)`) is applied unconditionally — there's no `@media (hover: hover)` / `(pointer: coarse)` guard, so touch devices simply never trigger it rather than getting a tailored touch state.

**File picker.** `backup/restore_backup_control.ts` uses a hidden native `<input type="file" accept=".zip">`, opened via a visible button (`file_input.click()`) — the OS's own file-open dialog, not drag-and-drop (no `drop`/`dragover` handling exists in `src`). Backup export goes the other way through `ui/file_download.ts`, which builds an object URL and clicks a hidden `<a download>` — "the one route every browser offers," per the code's own comment.

**Clipboard.** The diagnostics overlay's copy button (`log_export_overlay.ts`) tries `navigator.clipboard.writeText` first, and falls back to `textarea.select()` + `document.execCommand("copy")` for non-secure contexts — a deliberate two-tier input path for one feature.

### Cross-device data

Personal data lives in one IndexedDB database (`otis_dio_personal_data`, in `storage/indexed_db.ts`) plus a few `localStorage` keys — both scoped to the single browser install. Nothing in `src` syncs across devices automatically; moving data between devices is a manual action: "create backup" downloads a `.zip` (`manifest.json` + all object stores), "restore from file" reads one back in via the file picker described above.

### What the code doesn't do

No `getUserMedia`/`MediaRecorder`/`SpeechRecognition` (no camera or microphone input), no `Gamepad` API, no `Notification`, no geolocation, Bluetooth, USB, or HID access, and no service-worker/PWA-manifest code — all confirmed by their absence from every file under `src` (the only false-positive hits were in unrelated dev-lab experiment pages).