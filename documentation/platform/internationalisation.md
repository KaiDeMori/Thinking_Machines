# Internationalisation

The app translates the interface, not the conversation: the decisions that span several files.
English is the default locale; German, Spanish and Italian are the others, in a typed catalog under `src/localisation/`.

## Two language concerns

The interface language is the buttons, headings and labels, translated into a fixed set of locales and flipped with one choice.
How a person relates to language, a mother tongue, a language they practise, jargon they want kept in English, is rich and per person, so it lives in the person information, held by Otis, and not in a setting.
The bridge between the two is the language hint, one soft line in the system prompt that names the language to reply in.

## What stays English

The persona prose and the system instructions are English in each interface language: a model follows English instructions most reliably and writes fluently in any language, so one English persona keeps more of Otis than translated personas would, and an untranslated frame lets Otis switch languages when the person explores a foreign word.
Error text stays English as well, the chat notices, the storage and upgrade notices and the details of a failed test: a failure notice is technical truth, and a translation would obscure it.
The panels of the cloud worlds and the names on the visual shelf are not interface and stay English.
The manual is English only; Otis reading it in another interface language gets a table of each interface text beside its English, so a label the person names maps to the one the manual quotes.

## The catalog

One contract, `UI_strings`, that each catalog satisfies, so a catalog that omits a key fails the build.
A string that needs a value is a typed function on the contract, so there is no placeholder parsing and no runtime format step; each catalog owns the date formats it renders.
The interface language resolves in one place, `active_locale_id`: the language preference while one is stored, else the per-install language of the first startup, else English.
A stored name that is no locale reads as English.
The hint for Otis and the document's language tag derive from the locale, so Otis, the browser and assistive technology agree on the language; the Spanish hint names Spain, so Otis writes peninsular Spanish.
Adding a locale touches the id union, the options, the hint, the tag and the catalog; the options are checked by nothing, so a locale missing there is not offered.

## When the language changes

The router re-runs a page's render on navigation and re-applies the document language, so a change shows on the next render; the Language page opens itself again, so it shows in the chosen language at once.
The language is the first choice of a fresh browser, since each page after it is localised: the first startup writes a per-install language, and "I'm new here" turns it into the preference.

## Grammatical gender

A catalog holds each text once, and that one text serves each visual representation of Otis and each person.
The English catalog calls Otis "it".
A text speaks of Otis and to the person in a form that each gender shares.
Such a form ranks above the most usual wording.

## Locale notes

The English catalog is the reference the other catalogs are written from.
The German catalog uses the internationally common technical term, "Backup", "API-Key", "Diagnose-Log", rather than a coinage, since readers with any technical background find the coinages confusing; "wiederherstellen", "Farbschema" and "Startseite" are the exceptions where the English word does not work in a German sentence.
"Pagemark" is the app's own word in each catalog, a noun like "Backup" in German.
The vocabulary of the conversation history is one set of words per language, in the library, the dialog and the statement sentences alike: "Bibliothek", "Konversation", "Regal", "noch kein Regal", "einsortieren"; "biblioteca", "conversación", "estante", "sin estante todavía", "colocar en estante".
The Spanish catalog is peninsular, with the informal "tú" as the German has "du"; quoted titles take guillemets.
