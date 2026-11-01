# Read aloud

A press on Read aloud speaks the shown reply in a voice of the person's choice: the decisions that span several files.

## The speech provider

The speech comes from OpenAI, one snapshot of `gpt-4o-mini-tts` pinned by a constant, over plain fetch with no SDK between the app and the endpoint.
The OpenAI code lives in `src/openai/` beside `src/anthropic/`, with its own key guard, connection outcome and seam, so the two providers share no type.

## The key

The OpenAI key is optional and per install, stored beside the Anthropic key and left out of the archive like it.
A key is stored once its connection test passed, the model listing with the key; a field emptied and left removes the key without a test.
The first startup continues on the Anthropic test alone.

## Availability

One map says which feature needs which key, with `read_aloud` as its entry (`is_feature_available`).
The interface reads the map rather than a key store, so the elements of reading aloud appear and disappear with the key, and nothing stands in for a missing one.

## The spoken text

The spoken text comes from the renderer's own token stream, so the speech reads the same parse as the screen.
Paragraphs, headings, list items and blockquotes are spoken, a link as its text, inline code as its text; code blocks, formulas, tables and images are skipped, and emoji are removed.

## The reading

The whole spoken text goes out as one request.
The endpoint's limit is its own count of tokens, so no client predicts it: a refused piece is halved at the paragraph boundary nearest its middle, else at a sentence end, else at whitespace, both halves requested in parallel and halved again on refusal.
The pieces are concatenated in order into one file before the player appears; constant-bitrate mp3 gives the file a duration every player reads from its size.
A refusal that is not about the length fails the reading, which restores the button with one quiet line beneath it.
A speech request goes to the diagnostics log with its text and parameters, the audio bytes do not.

## The player

Playback is the browser's own audio player with its controls, so pause, seek, speed and the player's save entry come with it and the app builds none of them.
Nothing plays without the person's press on the player: Firefox refuses a play call that comes more than five seconds after the click, and a reading takes longer than that.
The slot beneath the reply holds the button, the disabled button while the request runs, or the player; a change of the shown reply ends the reading and releases the audio.
No audio is kept.

## The voice

The voice is a preference, chosen on the Appearance page from the voices of the model, with `marin` as the default; onboarding does not ask for it.
A sample sentence in the interface language plays through the same slot, seam and tone prompt as a reading.
One voice tone prompt, `otis/read_aloud/voice_tone_prompt.md`, goes as `instructions` with each request; it describes tone and pace and is judged by listening.
In expert mode the person edits the prompt on the Appearance page and hears the sample with it; an emptied field sends no instructions, and Reset brings the authored tuning back.

## Left

The documentation of the feature, and the German and Spanish strings, checked by Wally.
