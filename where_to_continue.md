# Where to continue: sorting the library

The next thing to build. Talked through at the end of the window of 2026-10-29; the artist's design came by mail, and the places below are as the code stands.

## The design

The artist's words:

- One line at the top of the Library that reads as a sentence: `Sorted by [last turn ▾] [newest first ▾]`, with two of the app's own dropdowns.
- Keys for now: last turn and started. The direction is said in words, newest first or oldest first; no arrows.
- One rule for the whole page: the conversations are sorted inside each shelf, and each shelf takes the place of its first conversation. "No shelf yet" follows the same rule.
- Default: last turn, newest first.

## Decided

- Two preferences, unvaulted, like `wide_column`: the sort key, `last_turn` or `started`, and the sort direction, `newest_first` or `oldest_first`. Defaults `last_turn` and `newest_first`. Both join the unvaulted list in `Tasks/Notes/data_vaulting_map.md`.
- The last turn of a conversation is its newest turn's `created_at`; a conversation without a turn sorts by its own `created_at`. Started is the conversation's `created_at`.
- A shelf's place is its first conversation's key, after the conversations in it are sorted; the no-shelf-yet group takes its place among the shelves by the same rule. One ordered list of groups, no fixed regions.
- `documentation/Terminology.md` gets the chapter "Sort": to order the library by a key and a direction. The word is free for it since the shelving identifiers lost it.

## Where things are

- The library is built by `render_home` in `src/pages/home_page.ts`: groups through `build_category_group`, rows through `build_shelf_row`, folding through the `folded_categories` preference.
- The order comes from `build_shelf_regions` in `src/conversation_history/shelf.ts`: shelves in their creation order, conversations oldest first inside a shelf, the unshelved ones newest first as their own region. This is the function the rule replaces.
- A preference is a `String_preference` with a resolver in `src/storage/preference_store.ts`; `read_wide_column` and `write_wide_column` are the pattern, `otis_dio_` on the key.
- The dropdown is `create_dropdown` in `src/ui/dropdown.ts`; its look on Home belongs in `src/styles/home.css`, the way the page selector's belongs in its own stylesheet.
- The strings live in the `home` block of `src/localisation/UI_strings_contract.ts` and the three catalogs: the sentence's "Sorted by", the two keys and the two directions, five strings.

## Steps

1. The order: a pure function over the conversations and the categories, key and direction in, the groups in order out, in `shelf.ts` in place of `build_shelf_regions`.
2. The preferences, with their defaults and resolvers, and the vault map's two lines.
3. The line on Home: the sentence with the two dropdowns, a choice writes its preference and renders the library again.
4. The gallery: the line with its dropdowns, in every theme.
5. The terminology's chapter, and the Home chapter of `documentation/experience/application_flow.md` and `documentation/experience/conversation_history.md` where they say the library is in creation order.

## Open

- Whether a choice renders Home again or re-sorts the list in place. Home renders fixed layouts, and a render is the simpler path.
- The German and Spanish words for the five strings.
- Whether the shelf row's date shows the key in use, the last turn or the start, or stays the start as today.
