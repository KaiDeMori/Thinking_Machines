# Pointers for the first task: the model per conversation

From the otis builder, written in the last fifth of the window of 2026-10-21 with the code still in view. Not a plan: the places and the traps, so the first flight is smooth. Wally's recommendation on the wall is per-conversation; this is how that lands.

## Where the model is decided today

- One setting for the whole app: `otis_dio_otis_model`, read by `read_selected_otis_model` in `src/storage/technical_config_storage.ts`, chosen in the hidden Model section of the technical configuration page (Ctrl+Shift+L).
- The turn reads it once, at `const selected_model = read_selected_otis_model()` in `src/otis/conversation_turn.ts`, and uses it three times: the log line, the request, and the context window size for the noon and dusk marks (`context_window_tokens_by_otis_model[selected_model]`).
- The usage record stores the model the response came from (`record.model`), so the Usage page already prices per model with nothing to change.

## The shape

- The conversation stores its model, like it stores its intent: an optional `model` on `Stored_conversation`, validated to `selectable_otis_model_ids`, absent meaning the app's setting. Optional, so no upgrade path and no database version change; converted Backups and old conversations keep working.
- One writer: the conversation page's switch writes it. The turn reads `conversation.model ?? read_selected_otis_model()` at the one place it reads the model today, and the three uses follow.
- The switch is an expert element: a button in the prompt box row beside the TTL, showing the model's short name, a click cycling the three. Same manner as the cache switch: quiet, one width, the class `expert`. Let the technical configuration page keep its dropdown as the app's default.
- The dictionary's Personal data entry needs nothing: a field on the conversation is already inside the vault. The vaulting map should name the new field with the other conversation fields.

## The traps

- The cache. A model change mid-conversation is a cold miss by definition: the cache is per model. The cache check will say "SAID WARM, WAS COLD" once, correctly. Either say so in the document and the clock, or reset the clock on a model switch; I would just say so.
- The context window marks. Switching to a model with a smaller window can make an old conversation cross noon or dusk at once. `crossed_context_window_mark` reads the window by model; the mark will be given on the next turn, which is right, but the document should say it.
- Prices. `usage_analysis.ts` has a row per model prefix; a new model id needs a row or it goes unpriced and the total reads low. The pricing page is the source, not memory; calm-fetch it.
- Keep-warm. The remembered request carries the model; a keep-warm after a model switch would warm the old model's cache for nothing. Drop the remembered request when the model changes, or let the next real send replace it; the second is what happens today, and one line in the keeper's comment is enough.
- Tests: the conversation history pair and the application flow pair will meet the new field and the new button; the hub's entry test walks every button, and the prompt box's row has a test that counts its controls.

## The question, if a raven builds it

Two heads: build raven for the field, the switch, the turn's read and the documents (`conversation_history.md` for the field, `application_flow.md` for the switch, `model_providers.md` for the cache and window notes); test raven after, with the build raven's notes. The cheat sheet is at `C:/haven/Smidja/conspiracy_theories/conspiracy_cheat_sheet.md`. Or by hand, with Wally in the pane: it is about the size of the cache switch, which took an hour.

## What I would decide first

Whether "the model" shows as the id or as a word. S and K know "Opus" and "Sonnet"; nobody says "claude-opus-5". A short name in the catalogs, three words, English in all three as the expert pages are.
