# Data vaulting map

Which stored values the storage seam guards with a halt, and which fall back: the decisions, and the map itself.
The technical configuration entries, the two API keys, the API key removal flag, the logging flag, the per-install language and the seen Otis version, are per install and outside the map.

## Terms

A vaulted value is one the person cannot re-create, so nothing wrong with it is repaired or overwritten: a value that is present and cannot be read halts the application, which writes nothing and shows the storage failure notice.
An unvaulted value is one the person re-creates with one choice, or the app clears in ordinary use, so it has a fallback: the value a fresh install starts with.
An absent value is the state of a fresh install and halts nothing.

## The gauge

Two questions decide a stored value, with the person about to discuss something precious with Otis and the value unreadable: is it important enough to deny the person access, and is there an obvious default?
A value is unvaulted when the first answer is no and the second yes; otherwise it is vaulted.

## Rules

The split is binary, so the line is drawn once for each value.
Vaulted is the default, and unvaulted is a whitelist in the seam, so a value falls back only where this map names it.
A malformed unvaulted value reads as its fallback and writes one entry to the diagnostics log per entry and page load; the next write stores the fallback.
A failure quotes the stored value where the person can see it: the halt's notice for a vaulted value, the log entry for an unvaulted one.
The halt's log entry names the store, the field and the reason and not the value, since the log leaves the browser and a vaulted value can be personal.
An unvaulted value that holds a well-formed but unknown identifier keeps its stored value and reads as the default, so a later build can give the old identifier a meaning.

## Language

Language is the unvaulted value whose fallback a person notices most, since the interface and Otis switch to English.
It stays unvaulted: each language appears in its own name, so a person finds Language and switches back with one choice.

## Vaulted

- `conversation_categories`
- `conversations`
- `custom_styles`
- `meetings`
- `notebooks`
- `pagemarks`
- `person_information`
- `tool_results`
- `unsent_prompts`: any string is a valid unsent prompt, so nothing about it fails to parse
- `usage_records`: vaulted so a corrupt record does not stay invisible

## Unvaulted

- `active_conversation_id`: a lost value opens Home, and the conversation stays on the shelf
- `blank_screen_color`
- `cache_clock_face`: a lost value shows the hourglass
- `cache_enabled`
- `cache_TTL`
- `code_font`
- `expert`: a lost value hides the expert elements until the switch is on again
- `expert_world_ids`
- `folded_categories`
- `font_size`
- `language`
- `library_sort_direction`: a lost value reads as newest first
- `library_sort_key`: a lost value reads as last turn
- `onboarding_completion_flag`: a lost value runs onboarding again, and Meet Otis finds its wrapped meeting, so nothing is discarded
- `onboarding_resume_step`: a lost value restarts an unfinished onboarding at Language
- `otis_model`
- `otis_reasoning_effort`
- `prompt_box_maximized`
- `reading_font`
- `theme`
- `unshelved_folded`: a lost value opens the shelf of the conversations with no shelf yet
- `visual_representation`
- `voice`: a lost value reads as the default voice
- `voice_tone_prompt`: the person's own tone prompt, any text or none; a missing value reads as the authored tuning
- `wide_column`
