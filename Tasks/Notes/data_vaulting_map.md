# Data vaulting map

Which values of the persisted state the storage seam guards with a halt, and which fall back. The terms Otis 1, Otis 2, and persisted state follow `Tasks/Notes/update_and_migration.md`, chapter Terms.

## Terms

- Vaulted — a stored value the person cannot re-create. It must never be overwritten by accident, and no fallback exists for it. Anything wrong with it halts the application, and nothing is written.
- Unvaulted — a stored value the person re-creates with one choice, or that the app clears in ordinary use. It has a defined fallback, which applies when the value is missing or malformed.

## Rules

- The split is binary. Every stored value is vaulted or unvaulted; there is no third category, because a third category would blur the line that has to be drawn anyway.
- Vaulted is the default. Unvaulted is a whitelist in the seam, and a value is unvaulted only when the mapping names it so.
- An unvaulted value that is missing or malformed reads as its fallback: the value a new user or a fresh install starts with. The fallback is written to the diagnostics log, and the next write stores it.
- Every failure quotes the stored value it failed on, in full and without a length cap: the halt's message for a vaulted value, which reaches the diagnostics log and the notice, and the log entry of a fallback for an unvaulted value.
- An unvaulted value that holds a well-formed but unknown identifier keeps its stored value. The resolver maps it to the default when reading, as `resolve_theme_id` does for the theme id `"pastel"`.

## Unvaulted in practice: language

Language is the unvaulted value whose fallback a person notices most, since the interface and Otis both switch to English. It is unvaulted all the same. Every button has a fixed place in one of the four corners, and every language appears in its own name ("Deutsch", not "German"), so a person finds the Appearance section and switches back after a few minutes of use.

If a language is ever split, for example Spanish into Peninsular and Mexican Spanish, the stored `espanol` becomes an unknown identifier. Without further work, `resolve_locale_id` maps it to `default_locale_id`, which is `english`, and the person picks their Spanish again. One migration step or one resolver alias that maps `espanol` to the new Peninsular id lands the person in Spanish instead. The extra step is a courtesy, not a requirement: the worst case is one choice.

## The mapping

### Vaulted

- `conversation_categories`
- `conversations`
- `current_user_id` – absent is legitimate (fresh install, or the pointer cleared after the last named user was deleted); a present value that matches no user record, the empty string included, halts
- `custom_styles`
- `meetings`
- `notebooks`
- `person_information`
- `tool_results`
- `unsent_prompts`
- `usage_records` – vaulted by the documented decision that a corrupt ledger must not stay invisible
- `user_id`
- `username` – an empty username hides the user from the Users page
- `watch_time_by_world` – earned, not chosen

### Unvaulted

- `active_conversation_id` – a lost value opens Home; the conversation stays on the shelf
- `blank_screen_color`
- `cache_enabled`
- `cache_TTL`
- `code_font`
- `expert_world_ids` – a choice, toggled per world with `E`
- `folded_category_ids`
- `font_size`
- `language` – see "Unvaulted in practice: language"
- `model_selection_revealed`
- `onboarding_resume_step` – a lost value skips the rest of an unfinished onboarding
- `otis_model`
- `otis_reasoning_effort`
- `prompt_box_maximized`
- `reading_font`
- `theme`
- `visual_representation`
- `wide_column`
