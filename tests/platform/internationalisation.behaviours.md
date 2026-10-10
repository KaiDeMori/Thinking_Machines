# documentation/platform/internationalisation.md

The behaviours below are the ones `documentation/platform/internationalisation.md` states, in its words.

## Shorthands

- interface language: The interface language — the buttons, headings and labels of the app.
- how a person relates to language: How a person relates to language — mother tongue, "I'm practising Spanish", "keep the jargon in English".
- language hint: The bridge is the language hint: one soft line in the system prompt telling Otis which language to reply in.
- language preference: Choosing a language stores it as the preference `otis_dio_language`, and the next screen shows in that language.
- id: The id is the spelled-out language name in ASCII.
- endonym: The endonym carries the diacritics (`espanol` is shown as `Español`).
- catalog: `UI_strings` is the contract, one interface that every catalog satisfies, so a catalog that omits a key fails the build.

## Internationalisation

- The app translates the interface, not the conversation.
- English is the default locale.
- German and Spanish are the other locales.

## Two language concerns, kept apart

- The interface language is translated into a fixed set of locales.
- The interface language is flipped with one selector.
- The controls inside a world are not interface and stay English in every interface language.
- The names on the visual shelf are not interface and stay English in every interface language.
- How a person relates to language is neither an interface setting nor a stored field; it lives in the person information.
- How a person relates to language is held and revised by Otis.
- The system prompt carries the language hint, one soft line telling Otis which language to reply in.
- Everything about how to think stays authored in English.

## Instructions stay English

- The persona prose is English in every interface language.
- The system instructions are English in every interface language.
- The meeting's opening words are interface copy per locale, not persona prose.
- The chat notices for a failed turn (`otis/system_notices.md`) are English in every interface language.
- The storage failure notice is English in every interface language.
- The database upgrade notice is English in every interface language.
- The details of a failed connection test are English in every interface language.
- The details of a failed meeting turn are English in every interface language.

## The seam

- `Locale_id` is `"english" | "deutsch" | "espanol"`.
- `Locale_id` has `english` as the default.
- `resolve_locale_id(stored_language)` answers the id that matches the stored value exactly, or nothing.
- When `resolve_locale_id(stored_language)` answers nothing, the language preference reads as the default.
- The id is the spelled-out language name in ASCII.
- The endonym carries the diacritics: `espanol` is shown as `Español`.
- `locale_options` lists the endonyms for the onboarding language step.
- `locale_options` lists the endonyms for the Appearance page.
- `UI_strings` is the contract, one interface that every catalog satisfies.
- A catalog that omits a key fails the build.
- A string that needs a value is a typed function on the contract, for example `home.shelf_date(created_at)`, so there is no placeholder parsing and no runtime format step.
- Each catalog owns the `Intl.DateTimeFormat` instances for the dates it renders.
- `current_UI_strings()` reads the language preference and returns the matching catalog.
- Pages read their strings from the catalog that `current_UI_strings()` returns, with full autocomplete.
- `language_hint_for_locale` derives the language hint `English` from the locale `english`.
- `language_hint_for_locale` derives the language hint `German` from the locale `deutsch`.
- `language_hint_for_locale` derives the language hint `Spanish (Spain)` from the locale `espanol`.
- The Spanish language hint names the region, so Otis writes peninsular Spanish.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's title.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's summary.
- The taxonomy proposal reads the same language hint as a firm target for the shelf's new category names.
- `language_tag_for_locale` maps the locale `english` to its BCP 47 primary tag `en`.
- `language_tag_for_locale` maps the locale `deutsch` to its BCP 47 primary tag `de`.
- `language_tag_for_locale` maps the locale `espanol` to its BCP 47 primary tag `es`.
- `apply_document_language` writes the BCP 47 primary tag to the document root.
- `locale_id_for_document_language` reads the BCP 47 primary tag back from the document root.
- `locale_id_for_document_language` lets the log export overlay open in the interface language without reading storage.
- `locale_id_for_document_language` lets the log export overlay open in the interface language also after a halt.
- Adding a locale touches the `Locale_id` union, the locale options, the language hint, the language tag, the catalog registration, and the catalog itself.
- The options list (`locale_options`) is checked by nothing, so a locale missing from it is not offered.

## Reactivity

- On navigation, the router re-runs each page's render.
- On navigation, the router re-applies the theme.
- On navigation, the router re-applies the font.
- On navigation, the router re-applies the document language.
- A language change shows on the next render.
- The language control on the Appearance page applies the document language.
- The language control on the Appearance page re-renders itself for instant feedback.
- `index.html` carries a static English `lang` as the pre-render default.

## Locale-first onboarding

- Language is the first onboarding step.
- Every screen after the onboarding language step is localised.
- Choosing a language stores it as the preference `otis_dio_language`.
- After a language is chosen, the next screen shows in that language.

## Locale notes

- The German catalog uses the internationally common technical term "Backup", not a German coinage.
- The German catalog uses the internationally common technical term "API-Key", not a German coinage.
- The German catalog uses the internationally common technical term "Diagnose-Log", not a German coinage.
- The German catalog uses the internationally common technical term "Sans-serif", not a German coinage.
- In the German catalog, compounds follow German spelling: "API-Key".
- In the German catalog, compounds follow German spelling: "Backup-Datei".
- As an exception, the German catalog uses "wiederherstellen" for restore.
- As an exception, the German catalog uses "Wiederherstellung" for restore.
- As an exception, the German catalog uses "Farbschema" for the theme.
- As an exception, the German catalog uses "Startseite" for Home.
- In the German vocabulary of the conversation history, a conversation is a "Konversation".
- In the German vocabulary of the conversation history, an intent is an "Intention".
- In the German vocabulary of the conversation history, a title is a "Titel".
- In the German vocabulary of the conversation history, a category is a "Kategorie".
- In the German vocabulary of the conversation history, the taxonomizing action is "einsortieren".
- The German vocabulary of the conversation history uses the same words in the shelf, the dialog, and the statement sentences.
- The Spanish catalog is written in peninsular Spanish.
- The Spanish catalog uses the informal "tú".
- The German catalog uses the informal "du".
- In the Spanish vocabulary of the conversation history, a conversation is a "conversación".
- In the Spanish vocabulary of the conversation history, a category is a "categoría".
- In the Spanish vocabulary of the conversation history, the taxonomizing action is "clasificar".
- The Spanish vocabulary of the conversation history uses the same words in the shelf, the dialog, and the statement sentences.
- In the Spanish catalog, quoted titles use guillemets («…»).
- In the Spanish catalog, Otis takes masculine agreement.
- In the German catalog, Otis takes masculine agreement: "seine".
- The manual is English only and is not translated.
- The manual's interface label, the conversation start button `conversation_start.intent_questions.help_with_this_place`, is in the catalogs.
- The manual's interface label, the Configuration hub entry `config_hub.manual`, is in the catalogs.
