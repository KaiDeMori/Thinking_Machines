# documentation/platform/internationalisation.md

The behaviours below are the ones `documentation/platform/internationalisation.md` states, in its words.

## Shorthands

- interface language: The interface language — the buttons, headings and labels of the app.
- language hint: The bridge is the language hint: one soft line in the system prompt telling Otis which language to reply in.
- language preference: Choosing a language stores it as the preference `otis_dio_language`, and the next screen shows in that language.
- id: The id is the spelled-out language name in ASCII.
- catalog: `UI_strings` is the contract, one interface that every catalog satisfies, so a catalog that omits a key fails the build.

## Internationalisation

- English is the default locale.

## Two language concerns, kept apart

- The system prompt carries the language hint, one soft line telling Otis which language to reply in.

## The seam

- The id is the spelled-out language name in ASCII.
- `current_UI_strings()` reads the language preference and returns the matching catalog.
- `language_hint_for_locale` derives the language hint `English` from the locale `english`.
- `language_hint_for_locale` derives the language hint `German` from the locale `deutsch`.
- `language_hint_for_locale` derives the language hint `Spanish (Spain)` from the locale `espanol`.
- The Spanish language hint names the region, so Otis writes peninsular Spanish.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's title.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's summary.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's new category names.
- `apply_document_language` writes the BCP 47 primary tag to the document root.
- `locale_id_for_document_language` lets the log export overlay open in the interface language also after a halt.

## Reactivity

- On navigation, the router re-applies the document language.
- The language control on the Appearance page applies the document language.

## Locale-first onboarding

- Language is the first onboarding step.
- Choosing a language stores it as the preference `otis_dio_language`.
