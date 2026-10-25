# Double-click Delete: facts

## a) The sequence that deletes today

- `open_custom_style_dialog` (`src/thinking_visuals/custom_style_dialog.ts`), edit mode only, Delete's handler:

```ts
delete_button?.addEventListener("click", (event) => {
  if (event.detail > 1) return;
  if (!delete_confirming) {
    delete_confirming = true;
    delete_button.dataset.confirming = "true";
    delete_button.textContent = "Confirm delete";
    return;
  }
  settle({ action: "delete" });
});
```

- The first click arms the same element: "Confirm delete", `data-confirming="true"`, red in `src/styles/custom_style_dialog.css`. No re-render, never disabled.
- A second click with `detail` 0 or 1 deletes: `begin_edit` awaits `delete_custom_style`, which awaits `delete_custom_style_record` on the store `custom_styles`.
- Enter or Space gives `detail` 0, so a second key press also deletes.

## b) Timing

- No timer; the armed state never expires.
- Only `reset_delete_confirm()` disarms: Reroll, a name `input`, `handle_hotkey_change`. Closing the dialog discards it.
- A second single click at any later time deletes: the designed two-step delete.
- The only clock is the system double-click setting behind `detail` (Windows defaults, not repo: 500 ms, 4 pixels). A second click inside both counts 2, ignored; outside either, 1, and deletes.

## c) Does a double-click reach the handler twice?

- Yes. Only `click` is listened to: no `dblclick`, no pointer events, no debounce.
- The clicks carry `detail` 1, then 2. The first arms; the second returns at the guard.
- A double-click leaves Delete armed, nothing deleted.

## d) The 2026-10-14 change

- The guard is `if (event.detail > 1) return;`: a click counted above 1 neither arms nor confirms.
- No other `event.detail` check exists in `src` (`src/otis/` unread by rule).
- `the_otis_builder/guestbook.md`, 2026-10-14 19:39: "one `if` to stop a double-click". Without git, the line's date is unconfirmed.
- `Tasks/Notes/wrecking_crew_findings.md`, moved 2026-10-13, still names the bug.

## e) Tests

- `tests/experience/thinking_visuals.test.ts` clicks Delete twice in two tests:
  - "The dialog opened by Update deletes the style." asserts `asks_for_confirmation: true`, `styles_while_confirming: 1`, `dialog_closed: true`, `records_in_storage: 0`, `bottom_band_on_the_shelf: null`.
  - "In the cloud world $world_id, New saves ... Update hides again." asserts Update hides and `all_custom_styles()` is empty.
- Both use jsdom's `click()`, which sets no `detail` (jsdom 29.1.1), so `detail` is 0. No test sends `detail` 2 or `dblclick`: the guard is untested.
- `tests/otis/` (prompt composition) unread by rule.

## f) Verdict

Without the guard, an ordinary double-click would delete, a real risk for a person, no speedrunner's trick; with it, a double-click only arms, untested.
