# Internationalisation

The app translates the interface, not the conversation. English is the default locale; German and Spanish are the others. The implementation is a small hand-rolled typed catalog in `src/localisation/` — no i18n library.

## Two language concerns, kept apart

1. Interface language — the static UI chrome (buttons, headings, labels). This is what is translated, into a fixed set of locales, flipped with one selector.
2. How a person relates to language — mother tongue, "I'm practising Spanish", "keep the jargon in English". This is rich and per-person, so it is not an interface setting and not a stored field; it lives in the person information (`Who I'm thinking with`) as voice-calibration nuance, held and revised by Otis.

The bridge is the `language_hint`: one soft line in the system prompt telling Otis which language to reply in by default, while everything about how to think stays authored in English.

## Instructions stay English

The persona prose and all system instructions are English-only regardless of interface language. A model follows English instructions most reliably and still produces fluent output in any language; the reply language is a surface choice. Keeping one English persona and letting the model render it preserves more of Otis than N hand-translated personas, and an un-translated frame lets Otis switch languages mid-conversation when the user explores a foreign word.

The transparent error notices are the one user-*facing* string that also stays English on purpose (`otis/system_notices.md`, the per-state chat sentences shown when a turn fails): a failure notice is technical truth, and translating it would obfuscate what happened rather than clarify it. This deliberately reversed an earlier stance that wanted the error strings translated.

## The seam

- `locale.ts` — `Locale_id` (`"english" | "deutsch" | "espanol"`, default `english`) and `resolve_locale_id(stored_language)`, which normalises case/whitespace and matches a known id exactly, falling back to the default. The id is the spelled-out language name in ASCII, never an abbreviation; the endonym carries the diacritics (`espanol` is shown as `Español`). `locale_options` carries the endonyms (`English`, `Deutsch`, `Español`), shared with the onboarding language step and the Appearance page.
- `UI_strings_contract.ts` — the `UI_strings` interface, the single source of truth. It doubles as the compile-time completeness check.
- `UI_strings_english.ts` / `UI_strings_deutsch.ts` / `UI_strings_espanol.ts` — one value object per locale, each declared `satisfies UI_strings`, so TypeScript refuses to build if a locale omits a key. Any string needing a variable is a typed function on the contract (for example `shelf_entry(title, created_at)`), so there is no placeholder parsing and no runtime format step. Each catalog owns its `Intl.DateTimeFormat` instances for the dates it renders.
- `current_UI_strings.ts` — `current_UI_strings()` resolves the effective current user's locale (`active_locale_id()`) and returns the matching catalog. Pages read `current_UI_strings().home.start_new_conversation` with full autocomplete, no magic-string keys.
- `language_hint.ts` — `language_hint_for_locale(locale_id)` derives the model-facing hint (`english → "English"`, `deutsch → "German"`, `espanol → "Spanish (Spain)"`), so the hint and the catalog flow from one source. The Spanish hint names the region so Otis writes peninsular Spanish. The sort proposal reads the same hint, as a firm target for the shelf's title, summary, and new category names (`experience/conversation_history.md`, Sorting a conversation).
- `document_language.ts` — `language_tag_for_locale(locale_id)` maps the locale to its BCP 47 primary language tag (`en`, `de`, `es`), and `apply_current_user_document_language()` writes it to `document.documentElement.lang`, so the browser and assistive technology know the interface language.

Adding a locale is four edits and one file: the `Locale_id` union and its `locale_options` entry, the language hint, the language tag, the catalog registration in `current_UI_strings.ts`, and the catalog itself. The `Record<Locale_id, …>` maps and the `satisfies` check make the build fail until every one is in place.

## Reactivity

The router re-runs each page's render on navigation and re-applies theme, font, and document language, so resolving the locale at render time is all that is needed — a language change shows on the next render. The language control on the Appearance page applies the document language and re-invokes its own render after the change for instant feedback. No observer machinery. `index.html` carries a static English `lang` as the pre-render default.

## Locale-first onboarding

Because every onboarding screen after it is localised, language is the first step. Choosing a language creates the parked onboarding user (`sessionStorage` `onboarding_user_id`) with the language set, without a username, and does not make it current. Both the catalog and the theme resolve through `read_effective_current_user()` (the in-progress onboarding user while a flow runs, otherwise the chosen user), so the new user's picks take effect immediately and bleed-free. The username step promotes the record to current.

## Locale notes

The English catalog is the reference the other two are written from. Authoring and translation are continuous craft, never a gate.

The German catalog uses the internationally common technical term, not a German coinage: "Backup", "User", "API-Key", "Diagnose-Log", "Sans-serif". Readers with even a little technical background find the coinages confusing, and Otis explains any term at the level a person needs. Compounds follow German spelling: "API-Key", "Backup-Datei", "Backup-Format". The exceptions are "wiederherstellen" and "Wiederherstellung" for restore, since "Restore" does not work in a German sentence; "Benutzername" for the username, which is established and separates the username from the name Otis uses for the person; "Farbschema" for the theme; and "Startseite" for Home.

The German vocabulary of the conversation history: a conversation is a "Konversation", an intent an "Intention", a title a "Titel", a category a "Kategorie", and the sort action "einsortieren" — the same words in the shelf, the dialog, and the statement sentences. The topic ("Thema") appears in no UI string, in German as in English.

The Spanish catalog is written in peninsular Spanish, the informal "tú" as the German uses "du".

The Spanish vocabulary of the conversation history: a conversation is a "conversación", a category a "categoría", and the sort action "clasificar" — the same words in the shelf, the dialog, and the statement sentences. Quoted titles use guillemets («…»). Otis takes masculine agreement, as the German uses "seine".

The manual itself is English-only by design and is never translated (`platform/technology.md`, The manual document); only its two interface labels are in the catalogs: the Conversation start button `conversation_start.intent_questions.help_with_this_place` and the Configuration hub entry `config_hub.manual`.
