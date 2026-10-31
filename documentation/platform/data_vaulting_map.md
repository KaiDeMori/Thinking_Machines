# Data vaulting map

Which values of the persisted state the storage seam guards with a halt, and which fall back. The persisted state is what `Persisted_state` (`src/backup/backup_archive.ts`) holds: localStorage entries and object stores. The technical configuration entries that `persisted_state_transfer.ts` leaves alone (`Terminology.md`, Technical configuration entry), the API key, the API key removal flag, the logging flag and the per-install language, are outside the persisted state and outside this map.

## Terms

- Vaulted — a stored value the person cannot re-create. It must never be overwritten by accident, and no fallback exists for it. Anything wrong with it halts the application, and nothing is written.
- Unvaulted — a stored value the person re-creates with one choice, or that the app clears in ordinary use. It has a defined fallback, which applies when the value is missing or malformed.
- Vault halt — what happens when a vaulted value is present and cannot be read: the application halts, writes nothing, and shows the storage failure notice. An absent value is the state of a fresh install and causes no vault halt.

## The gauge

Every stored value is decided by two questions. The scenario: the person has a precious topic to discuss with Otis, and the stored value cannot be read.

1. Is this value important enough to deny the person access?
2. Is there an obvious default?

A value is unvaulted only when the answer to the first question is no and the answer to the second is yes. Every other value is vaulted.

## Rules

- The split is binary. Every stored value is vaulted or unvaulted; there is no third category, because a third category would blur the line that has to be drawn anyway.
- Vaulted is the default. Unvaulted is a whitelist in the seam, and a value is unvaulted only when the mapping names it so.
- An unvaulted value that is missing or malformed reads as its fallback: the value a fresh install starts with, and the next write stores it. A malformed value writes its fallback to the diagnostics log once per entry and page load; a missing value is the state of a fresh install and writes nothing.
- Every failure quotes the stored value it failed on, in full and without a length cap, where the person can see it: the halt's notice for a vaulted value, and the log entry of a fallback for an unvaulted value, since a preference is not personal data. The halt's entry in the diagnostics log names the store, the field and the reason, and not the value: the log leaves the browser with a problem report, and a vaulted value can be personal.
- An unvaulted value that holds a well-formed but unknown identifier keeps its stored value. The resolver answers nothing for it, and the read answers the default, as `read_theme` does for the theme id `"pastel"`.

## Unvaulted in practice: language

Language is the unvaulted value whose fallback a person notices most, since the interface and Otis both switch to English. It is unvaulted all the same. Every button has a fixed place in one of the four corners, and every language appears in its own name ("Deutsch", not "German"), so a person finds the Appearance section and switches back after a few minutes of use.

If a language is ever split, for example Spanish into Peninsular and Mexican Spanish, the stored `espanol` becomes an unknown identifier. Without further work, `resolve_locale_id` answers nothing for it, the language read answers `default_locale_id`, which is `english`, and the person picks their Spanish again. One migration step or one resolver alias that maps `espanol` to the new Peninsular id lands the person in Spanish instead. The extra step is a courtesy, not a requirement: the worst case is one choice.

## The mapping

### Vaulted

- `conversation_categories`
- `conversations`
- `conversations_of_version_1` – a copy store: every conversation the upgrade handler of database version 2 changed, as version 1 stored it; nothing in the app reads it, and the restore checks it with the validator of `conversations` (`documentation/platform/data_and_storage.md`, Database version 2)
- `custom_styles`
- `meetings`
- `meetings_of_version_1` – a copy store: the meeting as version 1 stored it, when the upgrade handler of database version 2 changed it; read as `conversations_of_version_1` is
- `notebooks`
- `pagemarks`
- `person_information`
- `tool_results`
- `unsent_prompts` – one string entry per conversation; any string is a valid unsent prompt, so nothing about it can fail to parse
- `usage_records` – one record per model response; vaulted by the documented decision that a corrupt record must not stay invisible

### Unvaulted

- `active_conversation_id` – a lost value opens Home; the conversation stays on the shelf
- `blank_screen_color`
- `cache_enabled`
- `cache_TTL`
- `code_font`
- `expert` – the switch of the expert elements; a lost value hides them until it is switched on again
- `cache_clock_face` – the hourglass, the ring or the text; a lost value shows the hourglass
- `expert_world_ids` – a choice, toggled per world with `E`
- `folded_categories`
- `font_size`
- `language` – see "Unvaulted in practice: language"
- `library_sort_direction` – newest first or oldest first; a lost value reads as newest first
- `library_sort_key` – last turn or start; a lost value reads as last turn
- `onboarding_completion_flag` – a lost value runs onboarding again; Meet Otis finds its wrapped meeting and shows `Continue`, so nothing is discarded
- `onboarding_resume_step` – a lost value restarts an unfinished onboarding at Language
- `otis_model`
- `otis_reasoning_effort`
- `prompt_box_maximized`
- `reading_font`
- `theme`
- `unshelved_folded` – whether the shelf of the conversations with no shelf yet is folded; a lost value opens it
- `voice` – the voice a reading is spoken in; a lost value reads as the default voice
- `visual_representation`
- `wide_column`
