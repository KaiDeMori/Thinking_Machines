# Internationalisation

The app translates the interface, not the conversation. English is the default locale; German and Spanish are the others. The implementation is a small typed catalog of its own, under `src/localisation/`.

## Two language concerns, kept apart

1. The interface language — the buttons, headings and labels of the app. It is translated into a fixed set of locales and flipped with one selector. The panels of the cloud worlds and the names on the visual shelf are not interface and stay English in every language; the blank screen's colour control is interface text from the catalog.
2. How a person relates to language — mother tongue, "I'm practising Spanish", "keep the jargon in English". This is rich and per person, so it is neither an interface setting nor a stored field; it lives in the person information, held and revised by Otis.

The bridge is the language hint: one soft line in the system prompt telling Otis which language to reply in, while everything about how to think stays authored in English.

## Instructions stay English

The persona prose and the system instructions are English in every interface language. A model follows English instructions most reliably and still writes fluently in any language, so one English persona keeps more of Otis than translated personas would, and an untranslated frame lets Otis switch languages mid-conversation when the person explores a foreign word. The meeting's opening words are interface copy per locale, not persona prose.

Error text is English in every language as well: the chat notices for a failed turn (`otis/system_notices.md`), the storage failure notice, the database upgrade notice, and the details of a failed connection test or meeting turn. A failure notice is technical truth, and a translation would obscure what happened.

## The seam

Source folder: `src/localisation/`.

`Locale_id` is `"english" | "deutsch" | "espanol"`, with `english` as the default. `resolve_locale_id(stored_language)` answers the id that matches the stored value exactly, or nothing, and the language preference then reads as the default. The id is the spelled-out language name in ASCII; the endonym carries the diacritics (`espanol` is shown as `Español`), and `locale_options` lists the endonyms for the language page of the first startup and the Language page of the Configuration hub.

`UI_strings` is the contract, one interface that every catalog satisfies, so a catalog that omits a key fails the build. A string that needs a value is a typed function on the contract, for example `home.shelf_date(created_at)`, so there is no placeholder parsing and no runtime format step; each catalog owns the `Intl.DateTimeFormat` instances for the dates it renders. `current_UI_strings()` returns the catalog of the interface language, and pages read their strings from it with full autocomplete. The interface language resolves in one place, `active_locale_id`, in this order: the language preference `otis_dio_language` while it is stored; else the per-install language `otis_dio_first_startup_language`, which the language page of the first startup writes, when it names a locale; else English. Nothing else is tried. A stored preference that names no locale reads as the default, English, and the per-install language is not read while a preference is stored.

`language_hint_for_locale` derives the model-facing hint from the locale, `English`, `German`, `Spanish (Spain)`; the Spanish hint names the region, so Otis writes peninsular Spanish. The taxonomy proposal reads the same hint as a firm target for the library's titles, summaries and new category names. `language_tag_for_locale` maps the locale to its BCP 47 primary tag, `en`, `de`, `es`, and `apply_document_language` writes it to the document root, so the browser and assistive technology know the interface language; `locale_id_for_document_language` reads it back, which lets the log export overlay open in the interface language without reading storage, also after a halt.

Adding a locale touches the `Locale_id` union, the locale options, the language hint, the language tag, the catalog registration, and the catalog itself. The options list is checked by nothing, so a locale missing from it is not offered.

## Reactivity

The router re-runs each page's render on navigation and re-applies the theme, the font and the document language, so a language change shows on the next render. A choice on the Language page of the Configuration hub writes the language preference and opens the page again, so the page and its fixed actions show in the chosen language at once. `index.html` carries a static English `lang` as the pre-render default.

## Locale-first startup

The language is the first choice of a fresh browser, since every page after it is localised. The language page of the first startup writes the per-install language, `otis_dio_first_startup_language`, and the pages of the first startup after it show in that language. "I'm new here" on the question page writes the language preference, `otis_dio_language`, from the per-install language, or English while none is stored, and onboarding starts at the appearance step. From then on the interface language resolves from the preference, and the language hint, which reads the preference, names the same language. After the first startup, the language is chosen on the Language page of the Configuration hub.

## Locale notes

The English catalog is the reference the other two are written from. Authoring and translation are continuous craft.

"Pagemark" is the app's own word and stays untranslated in every catalog: "Pagemark" in German, a noun like "Backup", and "pagemark" in Spanish.

The German catalog uses the internationally common technical term, not a German coinage: "Backup", "API-Key", "Diagnose-Log", "Sans-serif". Readers with even a little technical background find the coinages confusing, and Otis explains any term at the level a person needs. Compounds follow German spelling: "API-Key", "Backup-Datei". The exceptions are "wiederherstellen" and "Wiederherstellung" for restore, since "Restore" does not work in a German sentence; "Farbschema" for the theme; and "Startseite" for Home.

The German vocabulary of the conversation history: the library is the "Bibliothek", a conversation a "Konversation", an intent an "Intention", a title a "Titel", a category a "Regal", an unshelved conversation has "noch kein Regal", and the shelving action is "einsortieren" — the same words in the library, the dialog, and the statement sentences. The topic ("Thema") appears in no UI string, in German as in English.

The Spanish catalog is written in peninsular Spanish, the informal "tú" as the German uses "du".

The Spanish vocabulary of the conversation history: the library is the "biblioteca", a conversation a "conversación", a category an "estante", an unshelved conversation is "sin estante todavía", and the shelving action "colocar en estante" — the same words in the library, the dialog, and the statement sentences. Quoted titles use guillemets («…»). Otis takes masculine agreement, as the German uses "seine".

The manual is English only and is not translated; its interface labels are in the catalogs: the conversation start button `conversation_start.intent_questions.help_with_this_place` and the Configuration hub entry `config_hub.manual`. Otis, reading the manual through its tool while the interface language is not English, gets a label table after the manual's text: every text of the interface, the English beside the interface language's, built from the contract and the catalogs by `label_pairs_for_locale` (`src/localisation/label_table.ts`), with a function's parameters written as their names in braces, so Otis can map a label the person names in their language to the English one the manual quotes.
