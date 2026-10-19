# documentation/platform/internationalisation.md

The behaviours below are the ones `documentation/platform/internationalisation.md` states, in its words.

## Shorthands

- interface language: The interface language — the buttons, headings and labels of the app.
- language hint: The bridge is the language hint: one soft line in the system prompt telling Otis which language to reply in.
- language preference: The language preference `otis_dio_language`.
- per-install language: The per-install language `otis_dio_first_startup_language`, which the language page of the first startup writes.
- id: The id is the spelled-out language name in ASCII.
- catalog: `UI_strings` is the contract, one interface that every catalog satisfies, so a catalog that omits a key fails the build.

## Internationalisation

- The app translates the interface, not the conversation.
- English is the default locale.

## Two language concerns, kept apart

- The system prompt carries the language hint, one soft line telling Otis which language to reply in.

## The seam

- The id is the spelled-out language name in ASCII.
- The endonym carries the diacritics (`espanol` is shown as `Español`), and `locale_options` lists the endonyms for the language page of the first startup and the Language page of the Configuration hub.
- `current_UI_strings()` returns the catalog of the interface language.
- The interface language resolves in one place, `active_locale_id`, in this order: the language preference `otis_dio_language` while it is stored; else the per-install language `otis_dio_first_startup_language` when it names a locale; else English. Nothing else is tried.
- A stored preference that names no locale reads as the default, English, and the per-install language is not read while a preference is stored.
- `language_hint_for_locale` derives the language hint `English` from the locale `english`.
- `language_hint_for_locale` derives the language hint `German` from the locale `deutsch`.
- `language_hint_for_locale` derives the language hint `Spanish (Spain)` from the locale `espanol`; the Spanish language hint names the region, so Otis writes peninsular Spanish.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's title, summary and new category names.
- `apply_document_language` writes the BCP 47 primary tag to the document root.
- `locale_id_for_document_language` lets the log export overlay open in the interface language also after a halt.

## Reactivity

- On navigation, the router re-applies the document language.
- A choice on the Language page of the Configuration hub writes the language preference and opens the page again, so the page and its fixed actions show in the chosen language at once.

## Locale-first startup

- "I'm new here" on the question page writes the language preference, `otis_dio_language`, from the per-install language, or English while none is stored, and onboarding starts at the appearance step.
- From then on the interface language resolves from the preference, and the language hint, which reads the preference, names the same language.
- After the first startup, the language is chosen on the Language page of the Configuration hub.

## Locale notes

- All three catalogs carry `update_notice`; the label table pairs it.
