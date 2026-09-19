# Internationalisation

The app translates the interface, not the conversation. English is the default locale; German is the second. The implementation is a small hand-rolled typed catalog in `src/localisation/` — no i18n library.

## Two language concerns, kept apart

1. Interface language — the static UI chrome (buttons, headings, labels). This is what is translated, into a fixed set of locales, flipped with one selector.
2. How a person relates to language — mother tongue, "I'm practising Spanish", "keep the jargon in English". This is rich and per-person, so it is not an interface setting and not a stored field; it lives in the person information (`Who I'm thinking with`) as voice-calibration nuance, held and revised by Otis.

The bridge is the `language_hint`: one soft line in the system prompt telling Otis which language to reply in by default, while everything about how to think stays authored in English.

## Instructions stay English

The persona prose and all system instructions are English-only regardless of interface language. A model follows English instructions most reliably and still produces fluent output in any language; the reply language is a surface choice. Keeping one English persona and letting the model render it preserves more of Otis than N hand-translated personas, and an un-translated frame lets Otis switch languages mid-conversation when the user explores a foreign word.

The transparent error notices are the one user-*facing* string that also stays English on purpose (`otis/system_notices.md`, the per-state chat sentences shown when a turn fails): a failure notice is technical truth, and translating it would obfuscate what happened rather than clarify it. This deliberately reversed an earlier stance that wanted the error strings translated.

## The seam

- `locale.ts` — `Locale_id` (`"english" | "deutsch"`, default `english`) and `resolve_locale_id(stored_language)`, which normalises case/whitespace and matches a known id exactly, falling back to the default. The id is the spelled-out language name, never an abbreviation. `locale_options` carries the endonyms (`English`, `Deutsch`), shared with the onboarding language step.
- `UI_strings_contract.ts` — the `UI_strings` interface, the single source of truth. It doubles as the compile-time completeness check.
- `UI_strings_english.ts` / `UI_strings_deutsch.ts` — one value object per locale, each declared `satisfies UI_strings`, so TypeScript refuses to build if a locale omits a key. Any string needing a variable is a typed function on the contract (for example `shelf_entry(title, created_at)`), so there is no placeholder parsing and no runtime format step.
- `current_UI_strings.ts` — `current_UI_strings()` resolves the effective current user's locale (`active_locale_id()`) and returns the matching catalog. Pages read `current_UI_strings().home.start_new_conversation` with full autocomplete, no magic-string keys.
- `language_hint.ts` — `language_hint_for_locale(locale_id)` derives the model-facing hint (`english → "English"`, `deutsch → "German"`), so the hint and the catalog flow from one source.

## Reactivity

The router re-runs each page's render on navigation and re-applies theme and font, so resolving the locale at render time is all that is needed — a language change shows on the next render. The language control on the Appearance page re-invokes its own render after the change for instant feedback. No observer machinery.

## Locale-first onboarding

Because every onboarding screen after it is localised, language is the first step. Choosing a language creates the parked onboarding user (`sessionStorage` `onboarding_user_id`) with the language set, without a name, and does not make it current. Both the catalog and the theme resolve through `read_effective_current_user()` (the in-progress onboarding user while a flow runs, otherwise the chosen user), so the new user's picks take effect immediately and bleed-free. The name step promotes the record to current.

## Known gaps

German authored prose (the longer onboarding, welcome, and intent-question strings) is a first-pass draft awaiting native-speaker review; the English remains the reference. Authoring and translation are continuous craft, never a gate.

The conversation history's strings carry their English text as placeholders in the German catalog, awaiting the German pass:

- `home.unsorted_heading`, `home.delete_conversation`, `home.confirm_delete_conversation`
- `conversation.sort_conversation`
- the whole `sort_dialog` section
- the whole `conversation_history` section (the three statement sentences)
- `conversation_start.intent_questions.talked_about`
