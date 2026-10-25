# Welcome

The doors, in order, as they stand on 2026-10-25. Wally opens the first ones by hand, before any file; this page is for after that.

## What to read

1. `documentation/Terminology.md`, the chapter "The person's words": library, shelf, shelve, page. Four words found with S; everything on the screen uses them, and the files keep their own.
2. `notebook/Art/the_icons/letter_from_the_artist.md`: the six glyphs and the one wish, the arrows in soft ink. The glyphs are in `assets/icons/` and wired.
3. `documentation/experience/application_flow.md`, chapters "Fixed actions and inline controls" and "The prompt box": the corners as they are now, the page selector top-left under the library, the dropdown.
4. `documentation/misc/list_on_the_wall.md`: the wall. The widened person base is done and says why there is no reasoning effort per conversation.
5. `C:/haven/Smidja/conspiracy_theories/conspiracy_cheat_sheet.md`: one raven through `Workflow`, model and effort named, effort `'max'`. Give the report a door: "if something important does not fit, say so in one line."

## Where things are

- The dropdown: `src/ui/dropdown.ts`, a popover list; used by the page selector, the model control, the technical configuration and the shelve dialog. No `<select>` is left in the pages.
- The page selector: `src/ui/page_selector.ts`, in the top-left slot under the library glyph: the arrows as a pair above, the number below.
- The glyph buttons: `fill_glyph_button` in `src/ui/fixed_actions.ts`; the word is in the tooltip and a hidden span, so a test that finds a button by its text still finds it.
- The dev pages: `src/dev/controls_gallery.html`, the small controls in every theme; `src/dev/conversation_mockup.html`, the Conversation page with nothing behind it. Look there first, dev Otis last.
- The conversation settings: `Conversation_settings` on the stored conversation, required; the default settings in `technical_config_storage.ts`; the model control in `src/ui/model_control.ts`.
- The keep-warm: `src/otis/cache_keep_warm.ts`, the sender and the schedule in one file. There is no keeper.
- The hall: `C:/haven/Hall/README.md`; the seat `thing/Hrafnsmal/otis_builder/README.md`; the calm tools, `calm-vitest` and `calm-md` among them, and `calm-css` wished for.

## What is open

- `tests/platform/data_and_storage.test.ts` still tests the deleted Otis 1 converter: the describe "Restoring an Otis 1 Backup", its helpers from `ada_id` down to `observe_the_ordinary_restore_path`, two tests in the version-2 block that use an Otis 1 archive, and twelve lines of its behaviours file. The type check is red on that file alone. A Sonnet's walk, with one run of calm-vitest on that file; the only red allowed is the known block "The database version", 44 tests, which waits for the update layer.
- The update layer for the required settings field: a version-3 handler that stamps old conversations with the default's model. Not yet; two of the new persons start fresh.
- The stars: S's coloured bookmarks per page. The field is in: `star` on `Stored_turn`, one of `star_colours`, yellow first, carried by the validator, written by `set_turn_star` in `src/storage/conversation_store.ts`; the dictionary has the entry. Not built: the hotkey on the Conversation page, the horizontal picker with yellow selected first and arrows to move, Enter to set, the hotkey again on a starred turn to remove, the star beside the page's heading, in the page selector's entries and on the library row. Otis sees nothing of them. Next: the artist draws about three shapes in `currentColor`, the stylesheet colours them, and the shape joins the field as a second key.
- The narrow viewport click-through, `notebook/clickthrough_narrow_viewports.md`, never done; the phone is S's to check, and the letter asks her.
- The hall's `calm-css` wish is with the tool builder.
- Documents say "page selector" where the thinking time document and the manual say pages; the manual is current as of this window.
